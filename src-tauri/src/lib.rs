// Cada contexto (library, catalog, scanner, categories, player) vira seu proprio
// modulo aqui conforme for implementado, cada um registrando so os seus commands.
mod catalog;
mod categories;
mod library;
mod scanner;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            library::choose_library_folder,
            library::bootstrap_library,
            library::get_last_library_path,
            library::set_last_library_path,
            categories::list_categories,
            categories::create_category,
            categories::rename_category,
            categories::delete_category,
            scanner::scan_library,
            scanner::confirm_rename,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
