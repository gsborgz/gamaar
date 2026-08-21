import { useEffect, useState, type MouseEvent } from "react";
import type { Category } from "../categories/api";
import type { Video } from "../catalog/types";
import { videoImageSrc } from "../catalog/imageSrc";
import { setVideoImage, setVideoTitle } from "./api";

interface VideoTagEditorProps {
  libraryPath: string;
  video: Video;
  categories: Category[];
  onToggleCategory: (categoryId: string) => Promise<void>;
  onVideoUpdated: (video: Video) => void;
  onClose: () => void;
}

export function VideoTagEditor({
  libraryPath,
  video,
  categories,
  onToggleCategory,
  onVideoUpdated,
  onClose,
}: VideoTagEditorProps) {
  const [busyImage, setBusyImage] = useState(false);
  const [titleDraft, setTitleDraft] = useState(video.title);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTitleDraft(video.title);
  }, [video.id, video.title]);

  function stopProp(event: MouseEvent) {
    event.stopPropagation();
  }

  async function handleToggleCategory(categoryId: string) {
    try {
      await onToggleCategory(categoryId);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleChangeImage() {
    setError(null);
    setBusyImage(true);
    try {
      const updated = await setVideoImage(libraryPath, video.id);
      if (updated) onVideoUpdated(updated);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusyImage(false);
    }
  }

  async function handleTitleBlur() {
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === video.title) {
      setTitleDraft(video.title);
      return;
    }
    try {
      const updated = await setVideoTitle(libraryPath, video.id, trimmed);
      onVideoUpdated(updated);
    } catch (err) {
      setError(String(err));
      setTitleDraft(video.title);
    }
  }

  const imageSrc = videoImageSrc(libraryPath, video);

  return (
    <div className="dialog-backdrop" style={{ zIndex: 60 }} onClick={onClose}>
      <div className="dialog" onClick={stopProp}>
        <div className="dialog-title">Editar vídeo</div>
        <div className="dialog-body">
          <div className="image-editor">
            <div className="image-editor-preview">
              {imageSrc ? (
                <img src={imageSrc} alt="" />
              ) : (
                <span className="panel-hint">Sem imagem</span>
              )}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
              <div className="field">
                <label className="field-label">Título</label>
                <input
                  className="input"
                  type="text"
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onBlur={handleTitleBlur}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                  style={{ marginTop: 6 }}
                />
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleChangeImage}
                disabled={busyImage}
              >
                {busyImage ? "Selecionando..." : "Alterar imagem..."}
              </button>
            </div>
          </div>

          {error && <p className="error-text">{error}</p>}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {categories.map((category) => {
              const checked = video.categoryIds.includes(category.id);
              return (
                <button
                  key={category.id}
                  type="button"
                  className={checked ? "tag tag-accent" : "tag tag-outline"}
                  style={{ cursor: "pointer" }}
                  onClick={() => handleToggleCategory(category.id)}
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
