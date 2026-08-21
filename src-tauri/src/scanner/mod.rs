use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use chrono::Utc;
use serde::Serialize;
use tauri::State;
use uuid::Uuid;
use walkdir::WalkDir;

use crate::catalog::{self, model::VideoEntry, CatalogLock};

/// Unica lista que importa para o scanner: qualquer arquivo com extensao fora
/// daqui e ignorado (nao vira video no catalogo). Isso cobre tanto legendas
/// (srt/ass/ssa/vtt/sub/idx/sup, que o mpv ja carrega sozinho na hora de tocar)
/// quanto qualquer outro arquivo auxiliar (nfo, jpg solto, etc.) que o usuario
/// deixe junto dos videos.
const VIDEO_EXTENSIONS: &[&str] = &["mp4", "mkv", "webm", "avi", "mov", "m4v"];

#[derive(Debug, Serialize)]
pub struct RenameCandidate {
    #[serde(rename = "missingVideoId")]
    missing_video_id: String,
    #[serde(rename = "missingPath")]
    missing_path: String,
    #[serde(rename = "newPath")]
    new_path: String,
    #[serde(rename = "fileSize")]
    file_size: u64,
}

#[derive(Debug, Serialize)]
pub struct ScanResult {
    added: Vec<VideoEntry>,
    #[serde(rename = "markedMissing")]
    marked_missing: Vec<VideoEntry>,
    #[serde(rename = "renameCandidates")]
    rename_candidates: Vec<RenameCandidate>,
}

fn is_video_file(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| VIDEO_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
        .unwrap_or(false)
}

/// Caminho relativo a `base`, sempre com "/" (portatil entre Windows/Linux/macOS).
fn to_portable_relative_path(base: &Path, full: &Path) -> String {
    full.strip_prefix(base)
        .unwrap_or(full)
        .components()
        .map(|c| c.as_os_str().to_string_lossy().to_string())
        .collect::<Vec<_>>()
        .join("/")
}

/// Varre `videos/`, compara com o catalogo e:
/// - adiciona arquivos novos (sem correspondente no catalogo nem candidato de rename);
/// - marca como "missing" (sem apagar) os catalogados que sumiram do disco;
/// - reativa ("ok") os que estavam "missing" e reapareceram no mesmo caminho;
/// - sugere reconexao (rename_candidates) quando um arquivo novo tem o mesmo
///   tamanho de um catalogado "missing" - nao relinca sozinho, so sugere.
#[tauri::command]
pub fn scan_library(
    lock: State<'_, CatalogLock>,
    library_path: String,
) -> Result<ScanResult, String> {
    let base = PathBuf::from(&library_path);
    let videos_dir = base.join("videos");
    if !videos_dir.is_dir() {
        return Err("A pasta videos/ nao existe nessa biblioteca.".into());
    }

    let mut found: HashMap<String, u64> = HashMap::new();
    for entry in WalkDir::new(&videos_dir)
        .into_iter()
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().is_file())
    {
        let path = entry.path();
        if !is_video_file(path) {
            continue;
        }
        let relative = to_portable_relative_path(&videos_dir, path);
        let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
        found.insert(relative, size);
    }

    catalog::with_catalog(&lock, &base, |catalog| {
        let known_paths: HashSet<String> =
            catalog.videos.iter().map(|v| v.path.clone()).collect();

        let mut newly_missing_ids = Vec::new();
        for video in catalog.videos.iter_mut() {
            match found.get(&video.path) {
                Some(&size) => {
                    if video.status == "missing" {
                        video.status = "ok".to_string();
                    }
                    video.file_size = size;
                }
                None => {
                    if video.status != "missing" {
                        video.status = "missing".to_string();
                        newly_missing_ids.push(video.id.clone());
                    }
                }
            }
        }

        let missing_by_size: HashMap<u64, Vec<usize>> = catalog
            .videos
            .iter()
            .enumerate()
            .filter(|(_, v)| v.status == "missing")
            .fold(HashMap::new(), |mut acc, (i, v)| {
                acc.entry(v.file_size).or_default().push(i);
                acc
            });

        let mut rename_candidates = Vec::new();
        let mut matched_missing_indexes: HashSet<usize> = HashSet::new();
        let mut added = Vec::new();

        for (path, size) in found.iter() {
            if known_paths.contains(path) {
                continue;
            }

            if let Some(candidates) = missing_by_size.get(size) {
                if let Some(&idx) = candidates.iter().find(|i| !matched_missing_indexes.contains(i)) {
                    matched_missing_indexes.insert(idx);
                    let missing_video = &catalog.videos[idx];
                    rename_candidates.push(RenameCandidate {
                        missing_video_id: missing_video.id.clone(),
                        missing_path: missing_video.path.clone(),
                        new_path: path.clone(),
                        file_size: *size,
                    });
                    continue;
                }
            }

            let title = Path::new(path)
                .file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| path.clone());
            let video = VideoEntry {
                id: format!("vid_{}", Uuid::new_v4().simple()),
                path: path.clone(),
                title,
                image: None,
                category_ids: Vec::new(),
                status: "ok".to_string(),
                added_at: Utc::now().to_rfc3339(),
                file_size: *size,
                progress: Default::default(),
            };
            added.push(video.clone());
            catalog.videos.push(video);
        }

        let marked_missing = newly_missing_ids
            .iter()
            .filter_map(|id| catalog.videos.iter().find(|v| &v.id == id).cloned())
            .collect();

        Ok(ScanResult {
            added,
            marked_missing,
            rename_candidates,
        })
    })
}

/// Aplica um rename_candidate sugerido pelo scan: reaproveita o registro
/// existente (mantendo id, titulo, categorias, progresso) so trocando o path.
#[tauri::command]
pub fn confirm_rename(
    lock: State<'_, CatalogLock>,
    library_path: String,
    video_id: String,
    new_path: String,
) -> Result<VideoEntry, String> {
    let base = PathBuf::from(&library_path);

    let full_path = base.join("videos").join(&new_path);
    let size = fs::metadata(&full_path)
        .map(|m| m.len())
        .map_err(|e| format!("Nao foi possivel ler o arquivo em videos/{new_path}: {e}"))?;

    catalog::with_catalog(&lock, &base, |catalog| {
        let video = catalog
            .videos
            .iter_mut()
            .find(|v| v.id == video_id)
            .ok_or_else(|| "Video nao encontrado no catalogo.".to_string())?;
        video.path = new_path;
        video.file_size = size;
        video.status = "ok".to_string();
        Ok(video.clone())
    })
}
