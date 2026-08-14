import { gradientForId } from "./gradientForId";

interface PosterCardProps {
  id: string;
  title: string;
  metaText?: string;
  fixedWidth?: boolean;
  onClick: () => void;
  onEditTags?: () => void;
}

export function PosterCard({
  id,
  title,
  metaText,
  fixedWidth,
  onClick,
  onEditTags,
}: PosterCardProps) {
  return (
    <div className={fixedWidth ? "poster-wrapper poster-wrapper-fixed" : "poster-wrapper"}>
      <div
        className="poster"
        style={{ background: gradientForId(id) }}
        onClick={onClick}
        onKeyDown={(event) => {
          if (event.key === "Enter") onClick();
        }}
        tabIndex={0}
        role="button"
        aria-label={title}
      >
        {onEditTags && (
          <button
            type="button"
            className="poster-edit-btn"
            aria-label={`Editar tags de ${title}`}
            onClick={(event) => {
              event.stopPropagation();
              onEditTags();
            }}
          >
            ✎
          </button>
        )}
        <div className="poster-title">{title}</div>
      </div>
      {metaText && <div className="poster-meta">{metaText}</div>}
    </div>
  );
}
