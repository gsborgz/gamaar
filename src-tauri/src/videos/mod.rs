use std::path::PathBuf;

use crate::catalog::{self, model::VideoEntry};

/// Listagem completa dos vídeos catalogados (Início/grade/busca usam isso).
/// Diferente do `scanner`, que só descobre/reconcilia arquivos com o disco.
#[tauri::command]
pub fn list_videos(library_path: String) -> Result<Vec<VideoEntry>, String> {
    let catalog = catalog::load(&PathBuf::from(library_path))?;
    Ok(catalog.videos)
}

/// Define do zero o conjunto de categorias associadas a um vídeo (usado pelo
/// editor de tags por vídeo).
#[tauri::command]
pub fn set_video_categories(
    library_path: String,
    video_id: String,
    category_ids: Vec<String>,
) -> Result<VideoEntry, String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    let known_ids: std::collections::HashSet<String> =
        catalog.categories.iter().map(|c| c.id.clone()).collect();

    let video = catalog
        .videos
        .iter_mut()
        .find(|v| v.id == video_id)
        .ok_or_else(|| "Video nao encontrado no catalogo.".to_string())?;
    video.category_ids = category_ids
        .into_iter()
        .filter(|id| known_ids.contains(id))
        .collect();
    let updated = video.clone();

    catalog::save(&path, &catalog)?;
    Ok(updated)
}
