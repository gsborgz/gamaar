import { useEffect, useState, type FormEvent } from "react";
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  type Category,
} from "./api";

interface CategoriesManagerProps {
  libraryPath: string;
}

export function CategoriesManager({ libraryPath }: CategoriesManagerProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newTopName, setNewTopName] = useState("");
  const [subNameByParent, setSubNameByParent] = useState<Record<string, string>>({});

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

  async function handleCreateTop(event: FormEvent) {
    event.preventDefault();
    if (!newTopName.trim()) return;
    try {
      await createCategory(libraryPath, newTopName, null);
      setNewTopName("");
      await reload();
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleCreateSub(parentId: string) {
    const name = subNameByParent[parentId]?.trim();
    if (!name) return;
    try {
      await createCategory(libraryPath, name, parentId);
      setSubNameByParent((prev) => ({ ...prev, [parentId]: "" }));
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

  async function handleRename(id: string, currentName: string) {
    const name = window.prompt("Novo nome da categoria:", currentName);
    if (!name || !name.trim() || name.trim() === currentName) return;
    try {
      await renameCategory(libraryPath, id, name);
      await reload();
    } catch (err) {
      setError(String(err));
    }
  }

  const topLevel = categories.filter((c) => !c.parentId);
  const childrenOf = (parentId: string) =>
    categories.filter((c) => c.parentId === parentId);

  return (
    <section className="panel">
      <h2>Categorias</h2>
      <p className="panel-hint">
        Categorias funcionam como tags que depois você vai poder atribuir aos
        vídeos. Cada subcategoria pertence a uma categoria de topo.
      </p>

      <form className="inline-form" onSubmit={handleCreateTop}>
        <input
          type="text"
          placeholder="Nova categoria"
          value={newTopName}
          onChange={(event) => setNewTopName(event.target.value)}
        />
        <button type="submit">Adicionar categoria</button>
      </form>

      {error && <p className="error-text">{error}</p>}
      {loading && <p className="panel-hint">Carregando...</p>}

      <ul className="category-list">
        {topLevel.map((category) => (
          <li key={category.id} className="category-item">
            <div className="category-row">
              <span>{category.name}</span>
              <span className="category-actions">
                <button onClick={() => handleRename(category.id, category.name)}>
                  Renomear
                </button>
                <button onClick={() => handleDelete(category.id)}>Excluir</button>
              </span>
            </div>

            <ul className="subcategory-list">
              {childrenOf(category.id).map((sub) => (
                <li key={sub.id} className="category-row subcategory-row">
                  <span>{sub.name}</span>
                  <span className="category-actions">
                    <button onClick={() => handleRename(sub.id, sub.name)}>
                      Renomear
                    </button>
                    <button onClick={() => handleDelete(sub.id)}>Excluir</button>
                  </span>
                </li>
              ))}
              <li className="inline-form subcategory-row">
                <input
                  type="text"
                  placeholder="Nova subcategoria"
                  value={subNameByParent[category.id] ?? ""}
                  onChange={(event) =>
                    setSubNameByParent((prev) => ({
                      ...prev,
                      [category.id]: event.target.value,
                    }))
                  }
                />
                <button onClick={() => handleCreateSub(category.id)}>
                  Adicionar subcategoria
                </button>
              </li>
            </ul>
          </li>
        ))}
      </ul>

      {!loading && topLevel.length === 0 && (
        <p className="panel-hint">Nenhuma categoria criada ainda.</p>
      )}
    </section>
  );
}
