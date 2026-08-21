import type { Category } from "../features/categories/api";

export type View = "home" | "tags";

interface SidebarProps {
  view: View;
  activeFilterIds: string[];
  pinnedCategories: Category[];
  libraryPath: string | null;
  onGoHome: () => void;
  onSelectFilter: (id: string) => void;
  onOpenTags: () => void;
  onOpenSettings: () => void;
}

export function Sidebar({
  view,
  activeFilterIds,
  pinnedCategories,
  libraryPath,
  onGoHome,
  onSelectFilter,
  onOpenTags,
  onOpenSettings,
}: SidebarProps) {
  function navClass(active: boolean) {
    return active ? "nav-item nav-item-active" : "nav-item";
  }

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">M</div>
        <span className="brand-wordmark">Marquee</span>
      </div>

      <button
        type="button"
        className={navClass(view === "home" && activeFilterIds.length === 0)}
        onClick={onGoHome}
      >
        <span className="nav-icon" aria-hidden="true">
          ⌂
        </span>
        <span>Início</span>
      </button>

      {pinnedCategories.map((category) => (
        <button
          key={category.id}
          type="button"
          className={navClass(
            view === "home" &&
              activeFilterIds.length === 1 &&
              activeFilterIds[0] === category.id,
          )}
          onClick={() => onSelectFilter(category.id)}
        >
          <span className="nav-icon" aria-hidden="true">
            ★
          </span>
          <span>{category.name}</span>
        </button>
      ))}

      <div style={{ flex: 1 }} />

      {libraryPath && (
        <div className="library-path-preview" title={libraryPath}>
          <span aria-hidden="true">📁</span>
          <span className="library-path-text">{libraryPath}</span>
        </div>
      )}

      <button type="button" className={navClass(view === "tags")} onClick={onOpenTags}>
        <span className="nav-icon" aria-hidden="true">
          ◈
        </span>
        <span>Categorias &amp; Tags</span>
      </button>

      <button type="button" className="nav-item" onClick={onOpenSettings}>
        <span className="nav-icon" aria-hidden="true">
          ⚙
        </span>
        <span>Configurações</span>
      </button>
    </aside>
  );
}
