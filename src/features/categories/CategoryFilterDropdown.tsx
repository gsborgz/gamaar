import { useEffect, useRef, useState } from "react";
import type { Category } from "./api";

interface CategoryFilterDropdownProps {
  categories: Category[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}

export function CategoryFilterDropdown({
  categories,
  selectedIds,
  onToggle,
}: CategoryFilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const label =
    selectedIds.length === 0
      ? "Todas as categorias"
      : selectedIds
          .map((id) => categories.find((c) => c.id === id)?.name)
          .filter(Boolean)
          .join(", ");

  // Favoritadas primeiro, mantendo a ordem original dentro de cada grupo.
  const sortedCategories = [...categories].sort(
    (a, b) => Number(b.favorite) - Number(a.favorite),
  );

  return (
    <div className="category-filter-dropdown" ref={containerRef}>
      <button
        type="button"
        className="input category-filter-trigger"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="category-filter-label">{label}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="category-filter-panel">
          {categories.length === 0 && (
            <p className="panel-hint" style={{ padding: "8px 10px" }}>
              Nenhuma categoria criada ainda.
            </p>
          )}
          {sortedCategories.map((category) => (
            <label key={category.id} className="category-filter-option">
              <input
                type="checkbox"
                checked={selectedIds.includes(category.id)}
                onChange={() => onToggle(category.id)}
              />
              <span>{category.name}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
