pub mod model;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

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

/// Serializa todo acesso a catalog.json dentro do processo: comandos como
/// editar tags de um video e persistir progresso ao fechar o player podem
/// disparar concorrentemente (ex: usuario mexendo nas tags enquanto o mpv
/// termina em background) e, sem isso, um load-modify-save podia pisar no
/// outro silenciosamente (o save que terminasse por ultimo vencia).
#[derive(Default)]
pub struct CatalogLock(Mutex<()>);

/// Le o catalogo com o lock tomado, sem persistir nada de volta.
pub fn load_locked(lock: &CatalogLock, library_path: &Path) -> Result<Catalog, String> {
    let _guard = lock.0.lock().unwrap();
    load(library_path)
}

/// Carrega, deixa `f` mutar o catalogo e salva o resultado, tudo com o lock
/// tomado do inicio ao fim - nenhum outro load/save concorrente pode
/// intercalar nesse meio-tempo.
pub fn with_catalog<T>(
    lock: &CatalogLock,
    library_path: &Path,
    f: impl FnOnce(&mut Catalog) -> Result<T, String>,
) -> Result<T, String> {
    let _guard = lock.0.lock().unwrap();
    let mut catalog = load(library_path)?;
    let result = f(&mut catalog)?;
    save(library_path, &catalog)?;
    Ok(result)
}
