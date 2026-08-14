use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::sync::Mutex;

use chrono::Utc;
use interprocess::local_socket::{prelude::*, GenericNamespaced, Stream as IpcStream};
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri_plugin_shell::ShellExt;

use crate::catalog;

const VIDEO_WINDOW_LABEL: &str = "marquee-video";

struct PlayerSession {
    child: Option<CommandChild>,
    pipe_name: String,
    video_id: String,
    library_path: String,
}

#[derive(Default)]
pub struct PlayerState(Mutex<Option<PlayerSession>>);

#[derive(Debug, Serialize, Deserialize, Default)]
pub struct PlaybackProgress {
    pub position: f64,
    pub duration: f64,
    pub paused: bool,
    pub running: bool,
}

fn ipc_request(pipe_name: &str, command: serde_json::Value) -> Result<serde_json::Value, String> {
    let name = pipe_name
        .to_ns_name::<GenericNamespaced>()
        .map_err(|e| e.to_string())?;
    let mut stream = IpcStream::connect(name).map_err(|e| e.to_string())?;
    let payload = json!({ "command": command }).to_string() + "\n";
    stream.write_all(payload.as_bytes()).map_err(|e| e.to_string())?;
    let mut reader = BufReader::new(stream);
    let mut line = String::new();
    reader.read_line(&mut line).map_err(|e| e.to_string())?;
    serde_json::from_str(&line).map_err(|e| format!("resposta invalida do mpv: {e}"))
}

fn ipc_get_property(pipe_name: &str, property: &str) -> Result<serde_json::Value, String> {
    let reply = ipc_request(pipe_name, json!(["get_property", property]))?;
    reply
        .get("data")
        .cloned()
        .ok_or_else(|| format!("mpv nao retornou '{property}'"))
}

fn ipc_set_property(pipe_name: &str, property: &str, value: serde_json::Value) -> Result<(), String> {
    ipc_request(pipe_name, json!(["set_property", property, value]))?;
    Ok(())
}

fn window_hwnd(window: &tauri::window::Window) -> Result<isize, String> {
    match window.window_handle().map_err(|e| e.to_string())?.as_raw() {
        RawWindowHandle::Win32(handle) => Ok(handle.hwnd.get()),
        _ => Err("Embedding de video so e suportado no Windows por enquanto.".into()),
    }
}

// Janela sem webview (precisa do cargo feature "unstable" do tauri): o mpv
// embutido via --wid precisa ser o unico dono da area de render dessa janela.
// Com uma WebviewWindow normal, o controle WebView2 fica por cima e o video
// nao aparece (so o audio toca) - foi exatamente o bug visto no teste manual.
fn ensure_video_window(app: &AppHandle) -> Result<tauri::window::Window, String> {
    if let Some(window) = app.get_window(VIDEO_WINDOW_LABEL) {
        return Ok(window);
    }
    let main_window = app
        .get_window("main")
        .ok_or_else(|| "Janela principal nao encontrada.".to_string())?;
    tauri::window::WindowBuilder::new(app, VIDEO_WINDOW_LABEL)
        .decorations(false)
        .visible(false)
        .skip_taskbar(true)
        // Sem isso, a janela do video e uma janela irma da principal: ao
        // clicar/mover a janela principal ela sobe no z-order e engole a do
        // video. Como "owned window" ela sempre fica acima da dona.
        .parent(&main_window)
        .map_err(|e| e.to_string())?
        .build()
        .map_err(|e| e.to_string())
}

fn persist_progress(
    library_path: &str,
    video_id: &str,
    position: f64,
    duration: f64,
) -> Result<(), String> {
    let base = PathBuf::from(library_path);
    let mut catalog = catalog::load(&base)?;
    if let Some(video) = catalog.videos.iter_mut().find(|v| v.id == video_id) {
        video.progress.position = position;
        video.progress.duration = duration;
        video.progress.completed = duration > 0.0 && position / duration >= 0.9;
        video.progress.last_played_at = Some(Utc::now().to_rfc3339());
    }
    catalog::save(&base, &catalog)
}

/// Lanca o mpv apontando pro arquivo resolvido a partir do catalogo, com a
/// posicao salva anteriormente, embutido numa janela sem decoracao dedicada
/// so ao video (a UI de controles fica na janela principal, em React).
#[tauri::command]
pub async fn launch_video(
    app: AppHandle,
    state: State<'_, PlayerState>,
    library_path: String,
    video_id: String,
) -> Result<(), String> {
    stop_session(&app, &state)?;

    let catalog = catalog::load(&PathBuf::from(&library_path))?;
    let video = catalog
        .videos
        .iter()
        .find(|v| v.id == video_id)
        .ok_or_else(|| "Video nao encontrado no catalogo.".to_string())?;

    let file_path = PathBuf::from(&library_path)
        .join(&catalog.settings.videos_dir)
        .join(&video.path);
    if !file_path.is_file() {
        return Err("Arquivo de video nao encontrado em disco.".into());
    }

    let video_window = ensure_video_window(&app)?;
    let hwnd = window_hwnd(&video_window)?;

    let pipe_name = format!("marquee-mpv-{}", uuid::Uuid::new_v4().simple());
    let start_at = video.progress.position.max(0.0);

    let (mut rx, child) = app
        .shell()
        .sidecar("mpv")
        .map_err(|e| e.to_string())?
        .args([
            file_path.to_string_lossy().to_string(),
            format!("--wid={hwnd}"),
            format!("--input-ipc-server={pipe_name}"),
            format!("--start={start_at}"),
            "--sub-auto=fuzzy".to_string(),
            "--force-window=yes".to_string(),
        ])
        .spawn()
        .map_err(|e| e.to_string())?;

    *state.0.lock().unwrap() = Some(PlayerSession {
        child: Some(child),
        pipe_name,
        video_id: video_id.clone(),
        library_path: library_path.clone(),
    });

    video_window.show().map_err(|e| e.to_string())?;

    let app_for_watcher = app.clone();
    tauri::async_runtime::spawn(async move {
        while let Some(event) = rx.recv().await {
            if let CommandEvent::Terminated(_) = event {
                let _ = app_for_watcher.emit("player://ended", ());
                if let Some(video_window) = app_for_watcher.get_window(VIDEO_WINDOW_LABEL) {
                    let _ = video_window.hide();
                }
                if let Some(player_state) = app_for_watcher.try_state::<PlayerState>() {
                    *player_state.0.lock().unwrap() = None;
                }
                break;
            }
        }
    });

    Ok(())
}

#[tauri::command]
pub fn get_progress(state: State<'_, PlayerState>) -> Result<PlaybackProgress, String> {
    let guard = state.0.lock().unwrap();
    let Some(session) = guard.as_ref() else {
        return Ok(PlaybackProgress::default());
    };

    let position = ipc_get_property(&session.pipe_name, "time-pos")
        .ok()
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);
    let duration = ipc_get_property(&session.pipe_name, "duration")
        .ok()
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);
    let paused = ipc_get_property(&session.pipe_name, "pause")
        .ok()
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    Ok(PlaybackProgress {
        position,
        duration,
        paused,
        running: true,
    })
}

#[tauri::command]
pub fn toggle_pause(state: State<'_, PlayerState>) -> Result<bool, String> {
    let guard = state.0.lock().unwrap();
    let session = guard.as_ref().ok_or_else(|| "Nada em reproducao.".to_string())?;
    let paused = ipc_get_property(&session.pipe_name, "pause")
        .ok()
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    ipc_set_property(&session.pipe_name, "pause", json!(!paused))?;
    Ok(!paused)
}

#[tauri::command]
pub fn seek(state: State<'_, PlayerState>, position: f64) -> Result<(), String> {
    let guard = state.0.lock().unwrap();
    let session = guard.as_ref().ok_or_else(|| "Nada em reproducao.".to_string())?;
    ipc_set_property(&session.pipe_name, "time-pos", json!(position))
}

#[tauri::command]
pub fn set_volume(state: State<'_, PlayerState>, level: f64) -> Result<(), String> {
    let guard = state.0.lock().unwrap();
    let session = guard.as_ref().ok_or_else(|| "Nada em reproducao.".to_string())?;
    ipc_set_property(&session.pipe_name, "volume", json!(level))
}

#[tauri::command]
pub fn set_video_window_bounds(
    app: AppHandle,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
) -> Result<(), String> {
    let Some(window) = app.get_window(VIDEO_WINDOW_LABEL) else {
        return Ok(());
    };
    window
        .set_position(tauri::PhysicalPosition::new(x, y))
        .map_err(|e| e.to_string())?;
    window
        .set_size(tauri::PhysicalSize::new(width, height))
        .map_err(|e| e.to_string())
}

fn stop_session(app: &AppHandle, state: &State<'_, PlayerState>) -> Result<(), String> {
    let session = state.0.lock().unwrap().take();
    let Some(mut session) = session else {
        return Ok(());
    };

    let position = ipc_get_property(&session.pipe_name, "time-pos")
        .ok()
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);
    let duration = ipc_get_property(&session.pipe_name, "duration")
        .ok()
        .and_then(|v| v.as_f64())
        .unwrap_or(0.0);
    let _ = persist_progress(&session.library_path, &session.video_id, position, duration);

    if let Some(child) = session.child.take() {
        let _ = child.kill();
    }
    if let Some(video_window) = app.get_window(VIDEO_WINDOW_LABEL) {
        let _ = video_window.hide();
    }
    Ok(())
}

#[tauri::command]
pub fn stop(app: AppHandle, state: State<'_, PlayerState>) -> Result<(), String> {
    stop_session(&app, &state)
}
