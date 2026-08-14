pub mod model;

use std::fs;
use std::path::{Path, PathBuf};

pub use model::Catalog;

pub fn catalog_path(library_path: &Path) -> PathBuf {
    library_path.join("catalog.json")
}

pub fn load(library_path: &Path) -> Result<Catalog, String> {
    let path = catalog_path(library_path);
    let data = fs::read_to_string(&path)
        .map_err(|e| format!("Nao foi possivel ler catalog.json: {e}"))?;
    serde_json::from_str(&data).map_err(|e| format!("catalog.json invalido: {e}"))
}

pub fn save(library_path: &Path, catalog: &Catalog) -> Result<(), String> {
    let path = catalog_path(library_path);
    let data = serde_json::to_string_pretty(catalog).map_err(|e| e.to_string())?;
    fs::write(&path, data).map_err(|e| format!("Nao foi possivel salvar catalog.json: {e}"))
}
