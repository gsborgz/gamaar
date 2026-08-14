import { PosterCard } from "./PosterCard";
import type { Video } from "../features/catalog/types";

interface ShelfProps {
  title: string;
  videos: Video[];
  onSeeAll?: () => void;
  onPlay: (id: string) => void;
  onEditTags: (id: string) => void;
}

export function Shelf({ title, videos, onSeeAll, onPlay, onEditTags }: ShelfProps) {
  return (
    <section className="shelf">
      <div className="shelf-header">
        <h2>{title}</h2>
        {onSeeAll && (
          <button type="button" className="btn btn-ghost" onClick={onSeeAll}>
            Ver tudo
          </button>
        )}
      </div>
      <div className="shelf-row">
        {videos.map((video) => (
          <PosterCard
            key={video.id}
            id={video.id}
            title={video.title}
            fixedWidth
            onClick={() => onPlay(video.id)}
            onEditTags={() => onEditTags(video.id)}
          />
        ))}
      </div>
    </section>
  );
}
