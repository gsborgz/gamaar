import { PosterCard } from "./PosterCard";
import { videoImageSrc } from "../features/catalog/imageSrc";
import type { Video } from "../features/catalog/types";

interface ShelfProps {
  title: string;
  videos: Video[];
  libraryPath: string;
  onSeeAll?: () => void;
  onPlay: (id: string) => void;
  onEditTags: (id: string) => void;
}

export function Shelf({
  title,
  videos,
  libraryPath,
  onSeeAll,
  onPlay,
  onEditTags,
}: ShelfProps) {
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
            imageSrc={videoImageSrc(libraryPath, video)}
            fixedWidth
            onClick={() => onPlay(video.id)}
            onEditTags={() => onEditTags(video.id)}
          />
        ))}
      </div>
    </section>
  );
}
