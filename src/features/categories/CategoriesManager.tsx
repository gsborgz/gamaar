import { useState, type FormEvent } from "react";
import type { Category } from "./api";

interface CategoriesManagerProps {
  categories: Category[];
  countByCategory: Record<string, number>;
  onCreate: (name: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleFavorite: (id: string) => Promise<void>;
}

export function CategoriesManager({
  categories,
  countByCategory,
  onCreate,
  onDelete,
  onToggleFavorite,
}: CategoriesManagerProps) {
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    try {
      await onCreate(newName);
      setNewName("");
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleDelete(id: string) {
    try {
      await onDelete(id);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleToggleFavorite(id: string) {
    try {
      await onToggleFavorite(id);
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <>
      <form className="inline-form" style={{ maxWidth: 420 }} onSubmit={handleCreate}>
        <input
          className="input"
          type="text"
          placeholder="Nome da nova tag"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        <button className="btn btn-primary" type="submit">
          + Adicionar
        </button>
      </form>

      {error && <p className="error-text">{error}</p>}

      <div className="tag-rows">
        {categories.map((category) => (
          <div key={category.id} className="tag-row">
            <div className="tag-row-main">
              <button
                type="button"
                className="tag-fav-btn"
                aria-label={category.favorite ? "Remover dos favoritos" : "Favoritar"}
                onClick={() => handleToggleFavorite(category.id)}
              >
                {category.favorite ? "★" : "☆"}
              </button>
              <span>{category.name}</span>
              <span className="tag-row-count">
                {countByCategory[category.id] ?? 0} título(s)
              </span>
            </div>
            <button
              type="button"
              className="btn btn-ghost tag-row-delete"
              aria-label={`Excluir ${category.name}`}
              onClick={() => handleDelete(category.id)}
            >
              🗑
            </button>
          </div>
        ))}
      </div>

      {categories.length === 0 && (
        <p className="panel-hint">Nenhuma categoria criada ainda.</p>
      )}
    </>
  );
}
