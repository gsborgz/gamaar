import type { MouseEvent } from "react";
import type { Category } from "../categories/api";
import type { Video } from "../catalog/types";

interface VideoTagEditorProps {
  video: Video;
  categories: Category[];
  onToggleCategory: (categoryId: string) => void;
  onClose: () => void;
}

export function VideoTagEditor({
  video,
  categories,
  onToggleCategory,
  onClose,
}: VideoTagEditorProps) {
  function stopProp(event: MouseEvent) {
    event.stopPropagation();
  }

  return (
    <div className="dialog-backdrop" style={{ zIndex: 60 }} onClick={onClose}>
      <div className="dialog" onClick={stopProp}>
        <div className="dialog-title">Tags de &quot;{video.title}&quot;</div>
        <div className="dialog-body">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {categories.map((category) => {
              const checked = video.categoryIds.includes(category.id);
              return (
                <button
                  key={category.id}
                  type="button"
                  className={checked ? "tag tag-accent" : "tag tag-outline"}
                  style={{ cursor: "pointer" }}
                  onClick={() => onToggleCategory(category.id)}
                >
                  {category.name}
                </button>
              );
            })}
            {categories.length === 0 && (
              <p className="panel-hint">
                Nenhuma tag criada ainda — crie em &quot;Categorias &amp; Tags&quot;.
              </p>
            )}
          </div>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
