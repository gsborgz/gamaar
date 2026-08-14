use std::collections::HashSet;
use std::path::PathBuf;

use chrono::Utc;
use uuid::Uuid;

use crate::catalog::{self, model::Category};

#[tauri::command]
pub fn list_categories(library_path: String) -> Result<Vec<Category>, String> {
    let catalog = catalog::load(&PathBuf::from(library_path))?;
    Ok(catalog.categories)
}

/// Cria uma categoria (parent_id None) ou subcategoria (parent_id Some).
/// So permite um nivel de aninhamento: uma subcategoria nao pode ser pai de outra.
#[tauri::command]
pub fn create_category(
    library_path: String,
    name: String,
    parent_id: Option<String>,
) -> Result<Category, String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("O nome da categoria nao pode ser vazio.".into());
    }

    if let Some(parent_id) = &parent_id {
        let parent = catalog
            .categories
            .iter()
            .find(|c| &c.id == parent_id)
            .ok_or_else(|| "Categoria pai nao encontrada.".to_string())?;
        if parent.parent_id.is_some() {
            return Err("So e permitido um nivel de subcategoria.".into());
        }
    }

    let category = Category {
        id: format!("cat_{}", Uuid::new_v4().simple()),
        name,
        parent_id,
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

/// Remove a categoria. Se for uma categoria de topo, suas subcategorias tambem
/// sao removidas (cascade), e as referencias em videos.categoryIds sao limpas.
#[tauri::command]
pub fn delete_category(library_path: String, id: String) -> Result<(), String> {
    let path = PathBuf::from(library_path);
    let mut catalog = catalog::load(&path)?;

    let ids_to_remove: HashSet<String> = std::iter::once(id.clone())
        .chain(
            catalog
                .categories
                .iter()
                .filter(|c| c.parent_id.as_deref() == Some(id.as_str()))
                .map(|c| c.id.clone()),
        )
        .collect();

    catalog.categories.retain(|c| !ids_to_remove.contains(&c.id));
    for video in catalog.videos.iter_mut() {
        video.category_ids.retain(|cid| !ids_to_remove.contains(cid));
    }

    catalog::save(&path, &catalog)?;
    Ok(())
}
