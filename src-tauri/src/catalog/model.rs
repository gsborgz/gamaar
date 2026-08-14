use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Settings {
    #[serde(rename = "videosDir")]
    pub videos_dir: String,
    #[serde(rename = "imagesDir")]
    pub images_dir: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            videos_dir: "videos".into(),
            images_dir: "images".into(),
        }
    }
}

/// Categoria plana com no maximo um nivel de aninhamento: `parent_id` ausente
/// significa "categoria" de topo, presente significa "subcategoria".
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Category {
    pub id: String,
    pub name: String,
    #[serde(rename = "parentId")]
    pub parent_id: Option<String>,
    #[serde(rename = "createdAt")]
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct Progress {
    pub position: f64,
    pub duration: f64,
    pub completed: bool,
    #[serde(rename = "lastPlayedAt")]
    pub last_played_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct VideoEntry {
    pub id: String,
    pub path: String,
    pub title: String,
    pub image: Option<String>,
    #[serde(rename = "categoryIds")]
    pub category_ids: Vec<String>,
    pub status: String,
    #[serde(rename = "addedAt")]
    pub added_at: String,
    #[serde(rename = "fileSize")]
    pub file_size: u64,
    pub progress: Progress,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Catalog {
    pub version: u32,
    pub settings: Settings,
    pub categories: Vec<Category>,
    pub videos: Vec<VideoEntry>,
}

impl Default for Catalog {
    fn default() -> Self {
        Self {
            version: 1,
            settings: Settings::default(),
            categories: Vec::new(),
            videos: Vec::new(),
        }
    }
}
