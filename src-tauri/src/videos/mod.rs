use std::fs;
use std::path::PathBuf;

use image::{imageops::FilterType, GenericImageView};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::catalog::{self, model::VideoEntry, CatalogLock};

/// Toda capa vira sempre esse tamanho (proporcao 2:3, igual ao poster da UI),
/// independente do que o usuario escolher - evita capas espichadas/cortadas
/// de forma inconsistente entre os videos.
const IMAGE_WIDTH: u32 = 400;
const IMAGE_HEIGHT: u32 = 600;

/// Redimensiona "cobrindo" o alvo (como `object-fit: cover`) e corta o
/// excesso central, em vez de espichar a imagem pra caber.
fn resize_cover(img: image::DynamicImage) -> image::DynamicImage {
    let (src_w, src_h) = img.dimensions();
    let scale = (IMAGE_WIDTH as f32 / src_w as f32).max(IMAGE_HEIGHT as f32 / src_h as f32);
    let new_w = ((src_w as f32) * scale).round().max(1.0) as u32;
    let new_h = ((src_h as f32) * scale).round().max(1.0) as u32;
    let resized = img.resize_exact(new_w, new_h, FilterType::Lanczos3);
    let x = new_w.saturating_sub(IMAGE_WIDTH) / 2;
    let y = new_h.saturating_sub(IMAGE_HEIGHT) / 2;
    resized.crop_imm(x, y, IMAGE_WIDTH.min(new_w), IMAGE_HEIGHT.min(new_h))
}

/// Listagem completa dos vídeos catalogados (Início/grade/busca usam isso).
/// Diferente do `scanner`, que só descobre/reconcilia arquivos com o disco.
#[tauri::command]
pub fn list_videos(
    lock: State<'_, CatalogLock>,
    library_path: String,
) -> Result<Vec<VideoEntry>, String> {
    let catalog = catalog::load_locked(&lock, &PathBuf::from(library_path))?;
    Ok(catalog.videos)
}

/// Define do zero o conjunto de categorias associadas a um vídeo (usado pelo
/// editor de tags por vídeo).
#[tauri::command]
pub fn set_video_categories(
    lock: State<'_, CatalogLock>,
    library_path: String,
    video_id: String,
    category_ids: Vec<String>,
) -> Result<VideoEntry, String> {
    let path = PathBuf::from(library_path);
    catalog::with_catalog(&lock, &path, |catalog| {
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
        Ok(video.clone())
    })
}

/// Titulo exibido e independente do nome do arquivo fisico - so muda o que
/// aparece no catalogo, nunca renomeia o arquivo em videos/.
#[tauri::command]
pub fn set_video_title(
    lock: State<'_, CatalogLock>,
    library_path: String,
    video_id: String,
    title: String,
) -> Result<VideoEntry, String> {
    let path = PathBuf::from(library_path);
    let title = title.trim().to_string();
    if title.is_empty() {
        return Err("O titulo nao pode ser vazio.".into());
    }

    catalog::with_catalog(&lock, &path, |catalog| {
        let video = catalog
            .videos
            .iter_mut()
            .find(|v| v.id == video_id)
            .ok_or_else(|| "Video nao encontrado no catalogo.".to_string())?;
        video.title = title;
        Ok(video.clone())
    })
}

/// Abre o dialogo nativo de escolher arquivo de imagem, redimensiona/corta
/// pro tamanho padrao e salva em images/, atualizando o catalogo. Retorna
/// None se o usuario cancelar o dialogo (nao e um erro).
#[tauri::command]
pub fn set_video_image(
    app: AppHandle,
    lock: State<'_, CatalogLock>,
    library_path: String,
    video_id: String,
) -> Result<Option<VideoEntry>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("Imagem", &["jpg", "jpeg", "png", "webp", "bmp", "gif"])
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let source_path = picked.into_path().map_err(|e| e.to_string())?;

    let img =
        image::open(&source_path).map_err(|e| format!("Nao foi possivel abrir a imagem: {e}"))?;
    let processed = resize_cover(img);

    let base = PathBuf::from(&library_path);
    let updated = catalog::with_catalog(&lock, &base, |catalog| {
        let images_dir = base.join(&catalog.settings.images_dir);
        fs::create_dir_all(&images_dir).map_err(|e| e.to_string())?;

        let video = catalog
            .videos
            .iter_mut()
            .find(|v| v.id == video_id)
            .ok_or_else(|| "Video nao encontrado no catalogo.".to_string())?;

        let old_image = video.image.clone();
        let file_name = format!("{video_id}.jpg");
        let dest_path = images_dir.join(&file_name);
        processed
            .to_rgb8()
            .save_with_format(&dest_path, image::ImageFormat::Jpeg)
            .map_err(|e| format!("Nao foi possivel salvar a imagem: {e}"))?;

        video.image = Some(file_name.clone());
        let updated = video.clone();

        if let Some(old) = old_image {
            if old != file_name {
                let _ = fs::remove_file(images_dir.join(old));
            }
        }

        Ok(updated)
    })?;

    Ok(Some(updated))
}
