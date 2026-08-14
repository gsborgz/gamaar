use std::path::PathBuf;

use chrono::Utc;
use uuid::Uuid;

use crate::catalog::{self, model::Category};

#[tauri::command]
pub fn list_categories(library_path: String) -> Result<Vec<Category>, String> {
    let catalog = catalog::load(&PathBuf::from(library_path))?;
    Ok(catalog.categories)
}

#[tauri::command]
pub fn create_category(library_path: String, name: String) -> Result<Category, String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("O nome da categoria nao pode ser vazio.".into());
    }

    let category = Category {
        id: format!("cat_{}", Uuid::new_v4().simple()),
        name,
        favorite: false,
        created_at: Utc::now().to_rfc3339(),
    };
    catalog.categories.push(category.clone());
    catalog::save(&path, &catalog)?;
    Ok(category)
}

#[tauri::command]
pub fn rename_category(library_path: String, id: String, name: String) -> Result<(), String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("O nome da categoria nao pode ser vazio.".into());
    }

    let entry = catalog
        .categories
        .iter_mut()
        .find(|c| c.id == id)
        .ok_or_else(|| "Categoria nao encontrada.".to_string())?;
    entry.name = name;
    catalog::save(&path, &catalog)?;
    Ok(())
}

/// Favoritar uma categoria e o que a torna um item fixo no sidebar.
#[tauri::command]
pub fn toggle_favorite(library_path: String, id: String) -> Result<Category, String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    let entry = catalog
        .categories
        .iter_mut()
        .find(|c| c.id == id)
        .ok_or_else(|| "Categoria nao encontrada.".to_string())?;
    entry.favorite = !entry.favorite;
    let updated = entry.clone();
    catalog::save(&path, &catalog)?;
    Ok(updated)
}

/// Remove a categoria e limpa as referencias em videos.categoryIds.
#[tauri::command]
pub fn delete_category(library_path: String, id: String) -> Result<(), String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    catalog.categories.retain(|c| c.id != id);
    for video in catalog.videos.iter_mut() {
        video.category_ids.retain(|cid| cid != &id);
    }

    catalog::save(&path, &catalog)?;
    Ok(())
}
