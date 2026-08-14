import { useEffect, useState, type FormEvent } from "react";
import { createCategory, deleteCategory, listCategories, type Category } from "./api";

interface CategoriesManagerProps {
  libraryPath: string;
}

export function CategoriesManager({ libraryPath }: CategoriesManagerProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  async function reload() {
    setLoading(true);
    setError(null);
    try {
      setCategories(await listCategories(libraryPath));
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraryPath]);

  async function handleCreate(event: FormEvent) {
    event.preventDefault();
    if (!newName.trim()) return;
    try {
      await createCategory(libraryPath, newName);
      setNewName("");
      await reload();
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteCategory(libraryPath, id);
      await reload();
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <section className="panel">
      <h2>Categorias</h2>
      <p className="panel-hint">
        Categorias funcionam como tags que depois você vai poder atribuir aos
        vídeos.
      </p>

      <form className="inline-form" onSubmit={handleCreate}>
        <input
          type="text"
          placeholder="Nova categoria"
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit">Adicionar categoria</button>
      </form>

      {error && <p className="error-text">{error}</p>}
      {loading && <p className="panel-hint">Carregando...</p>}

      <div className="chip-list">
        {categories.map((category) => (
          <span key={category.id} className="chip">
            {category.name}
            <button
              type="button"
              className="chip-remove"
              aria-label={`Excluir categoria ${category.name}`}
              onClick={() => handleDelete(category.id)}
            >
              ×
            </button>
          </span>
        ))}
      </div>

      {!loading && categories.length === 0 && (
        <p className="panel-hint">Nenhuma categoria criada ainda.</p>
      )}
    </section>
  );
}
