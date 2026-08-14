import { invoke } from "@tauri-apps/api/core";

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
}

export function listCategories(libraryPath: string): Promise<Category[]> {
  return invoke<Category[]>("list_categories", { libraryPath });
}

export function createCategory(
  libraryPath: string,
  name: string,
  parentId: string | null,
): Promise<Category> {
  return invoke<Category>("create_category", { libraryPath, name, parentId });
}

export function renameCategory(
  libraryPath: string,
  id: string,
  name: string,
): Promise<void> {
  return invoke("rename_category", { libraryPath, id, name });
}

export function deleteCategory(libraryPath: string, id: string): Promise<void> {
  return invoke("delete_category", { libraryPath, id });
}
