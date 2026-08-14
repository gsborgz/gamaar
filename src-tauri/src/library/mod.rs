use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tauri_plugin_dialog::DialogExt;

use crate::catalog::{self, Catalog};

#[derive(Debug, Serialize)]
pub struct LibraryStatus {
    path: String,
    #[serde(rename = "videosDirCreated")]
    videos_dir_created: bool,
    #[serde(rename = "imagesDirCreated")]
    images_dir_created: bool,
    #[serde(rename = "catalogCreated")]
    catalog_created: bool,
}

/// Abre o dialogo nativo de escolha de pasta e retorna o caminho escolhido
/// (ou None se o usuario cancelar).
#[tauri::command]
pub fn choose_library_folder(app: AppHandle) -> Result<Option<String>, String> {
    match app.dialog().file().blocking_pick_folder() {
        Some(folder) => {
            let path = folder.into_path().map_err(|e| e.to_string())?;
            Ok(Some(path.to_string_lossy().to_string()))
        }
        None => Ok(None),
    }
}

/// Garante que `videos/`, `images/` e `catalog.json` existem na pasta da
/// biblioteca. Nunca sobrescreve um catalog.json ja existente - so valida
/// que ele e legivel.
#[tauri::command]
pub fn bootstrap_library(path: String) -> Result<LibraryStatus, String> {
    let base = PathBuf::from(&path);
    if !base.is_dir() {
        return Err("O caminho informado nao e uma pasta valida.".into());
    }

    let videos_dir = base.join("videos");
    let images_dir = base.join("images");
    let videos_dir_created = !videos_dir.exists();
    let images_dir_created = !images_dir.exists();
    fs::create_dir_all(&videos_dir).map_err(|e| format!("Nao foi possivel criar videos/: {e}"))?;
    fs::create_dir_all(&images_dir).map_err(|e| format!("Nao foi possivel criar images/: {e}"))?;

    let catalog_path = catalog::catalog_path(&base);
    let catalog_created = !catalog_path.exists();
    if catalog_created {
        catalog::save(&base, &Catalog::default())?;
    } else {
        // biblioteca ja existente: so confirma que da pra ler, nunca sobrescreve.
        catalog::load(&base)?;
    }

    Ok(LibraryStatus {
        path,
        videos_dir_created,
        images_dir_created,
        catalog_created,
    })
}

/// Conveniencia guardada FORA da biblioteca (config do app), so para
/// reabrir a ultima pasta usada. Nao faz parte do catalog.json portatil.
#[derive(Debug, Serialize, Deserialize, Default)]
struct AppConfig {
    #[serde(rename = "lastLibraryPath")]
    last_library_path: Option<String>,
}

fn app_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("config.json"))
}

#[tauri::command]
pub fn get_last_library_path(app: AppHandle) -> Result<Option<String>, String> {
    let path = app_config_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let data = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let cfg: AppConfig = serde_json::from_str(&data).unwrap_or_default();
    Ok(cfg.last_library_path)
}

#[tauri::command]
pub fn set_last_library_path(app: AppHandle, path: String) -> Result<(), String> {
    let cfg_path = app_config_path(&app)?;
    let cfg = AppConfig {
        last_library_path: Some(path),
    };
    let data = serde_json::to_string_pretty(&cfg).map_err(|e| e.to_string())?;
    fs::write(&cfg_path, data).map_err(|e| e.to_string())
}
