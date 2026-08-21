use tauri::Manager;

// Cada contexto (library, catalog, scanner, categories, player) vira seu proprio
// modulo aqui conforme for implementado, cada um registrando so os seus commands.
mod catalog;
mod categories;
mod library;
mod player;
mod scanner;
mod videos;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .manage(player::PlayerState::default())
        .manage(catalog::CatalogLock::default())
        // Sem isso, fechar o app pela janela (X) enquanto um video toca nunca
        // passa pelo cleanup do React (unmount so acontece se a UI ainda
        // estiver viva) - o mpv ficava orfao rodando em background e o
        // progresso da sessao nunca era salvo.
        .on_window_event(|window, event| {
            if window.label() == "main" && matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
                player::stop_on_app_close(window.app_handle());
            }
        })
        .invoke_handler(tauri::generate_handler![
            library::choose_library_folder,
            library::bootstrap_library,
            library::get_last_library_path,
            library::set_last_library_path,
            categories::list_categories,
            categories::create_category,
            categories::rename_category,
            categories::delete_category,
            categories::toggle_favorite,
            scanner::scan_library,
            scanner::confirm_rename,
            videos::list_videos,
            videos::set_video_categories,
            videos::set_video_title,
            videos::set_video_image,
            player::launch_video,
            player::get_progress,
            player::toggle_pause,
            player::seek,
            player::set_volume,
            player::set_video_window_bounds,
            player::stop,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
