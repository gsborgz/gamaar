import { useEffect, useMemo, useState } from "react";
import { bootstrapLibrary, getLastLibraryPath } from "../features/library/api";
import { LibraryPicker } from "../features/library/LibraryPicker";
import {
  createCategory,
  deleteCategory,
  listCategories,
  toggleFavorite,
  type Category,
} from "../features/categories/api";
import { CategoriesManager } from "../features/categories/CategoriesManager";
import { CategoryFilterDropdown } from "../features/categories/CategoryFilterDropdown";
import {
  confirmRename,
  scanLibrary,
  type RenameCandidate,
} from "../features/scanner/api";
import { listVideos, setVideoCategories } from "../features/videos/api";
import type { Video } from "../features/catalog/types";
import { VideoTagEditor } from "../features/videos/VideoTagEditor";
import { SettingsDialog } from "../features/settings/SettingsDialog";
import { PlayerOverlay } from "../features/player/PlayerOverlay";
import { Sidebar, type View } from "./Sidebar";
import { Shelf } from "../shared/Shelf";
import { PosterCard } from "../shared/PosterCard";
import { videoImageSrc } from "../features/catalog/imageSrc";
import "./tokens.css";
import "../shared/ui.css";
import "./App.css";

function formatScanLabel(date: Date | null): string {
  if (!date) return "nunca";
  return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function App() {
  const [libraryPath, setLibraryPath] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [lastScanAt, setLastScanAt] = useState<Date | null>(null);
  const [renameCandidates, setRenameCandidates] = useState<RenameCandidate[]>([]);

  const [view, setView] = useState<View>("home");
  const [activeFilterIds, setActiveFilterIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);

  async function loadLibraryData(path: string) {
    setError(null);
    try {
      const scanResult = await scanLibrary(path);
      setRenameCandidates(scanResult.renameCandidates);
      const [cats, vids] = await Promise.all([listCategories(path), listVideos(path)]);
      setCategories(cats);
      setVideos(vids);
      setLastScanAt(new Date());
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleConfirmRename(candidate: RenameCandidate) {
    if (!libraryPath) return;
    try {
      await confirmRename(libraryPath, candidate.missingVideoId, candidate.newPath);
      setRenameCandidates((prev) =>
        prev.filter((c) => c.missingVideoId !== candidate.missingVideoId),
      );
      setVideos(await listVideos(libraryPath));
    } catch (err) {
      setError(String(err));
    }
  }

  useEffect(() => {
    (async () => {
      try {
        const last = await getLastLibraryPath();
        if (last) {
          await bootstrapLibrary(last);
          setLibraryPath(last);
          await loadLibraryData(last);
        }
      } catch (err) {
        setError(String(err));
      } finally {
        setRestoring(false);
      }
    })();
  }, []);

  async function handleLibraryReady(path: string) {
    setLibraryPath(path);
    await loadLibraryData(path);
  }

  function goHome() {
    setView("home");
    setActiveFilterIds([]);
    setSearchQuery("");
  }
  function selectFilter(id: string) {
    setView("home");
    setActiveFilterIds([id]);
  }
  function toggleFilterTag(id: string) {
    setView("home");
    setActiveFilterIds((prev) =>
      prev.includes(id) ? prev.filter((existing) => existing !== id) : [...prev, id],
    );
  }
  function openTags() {
    setView("tags");
  }

  async function handleCreateCategory(name: string) {
    if (!libraryPath) return;
    await createCategory(libraryPath, name);
    setCategories(await listCategories(libraryPath));
  }

  async function handleDeleteCategory(id: string) {
    if (!libraryPath) return;
    await deleteCategory(libraryPath, id);
    const [cats, vids] = await Promise.all([
      listCategories(libraryPath),
      listVideos(libraryPath),
    ]);
    setCategories(cats);
    setVideos(vids);
    setActiveFilterIds((prev) => prev.filter((existing) => existing !== id));
  }

  async function handleToggleFavorite(id: string) {
    if (!libraryPath) return;
    const updated = await toggleFavorite(libraryPath, id);
    setCategories((prev) => prev.map((c) => (c.id === id ? updated : c)));
  }

  async function handleToggleVideoCategory(categoryId: string) {
    if (!libraryPath || !editingVideoId) return;
    const video = videos.find((v) => v.id === editingVideoId);
    if (!video) return;
    const nextIds = video.categoryIds.includes(categoryId)
      ? video.categoryIds.filter((id) => id !== categoryId)
      : [...video.categoryIds, categoryId];
    const updated = await setVideoCategories(libraryPath, editingVideoId, nextIds);
    setVideos((prev) => prev.map((v) => (v.id === editingVideoId ? updated : v)));
  }

  function handleVideoUpdated(updated: Video) {
    setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
  }

  const pinnedCategories = useMemo(
    () => categories.filter((c) => c.favorite),
    [categories],
  );
  const countByCategory = useMemo(
    () =>
      Object.fromEntries(
        categories.map((c) => [c.id, videos.filter((v) => v.categoryIds.includes(c.id)).length]),
      ),
    [categories, videos],
  );

  const continueWatching = useMemo(
    () => videos.filter((v) => v.progress.position > 0 && !v.progress.completed),
    [videos],
  );
  const recentlyAdded = useMemo(
    () => [...videos].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1)),
    [videos],
  );
  const shelves = useMemo(
    () =>
      categories
        .map((category) => ({
          category,
          videos: videos.filter((v) => v.categoryIds.includes(category.id)),
        }))
        .filter((shelf) => shelf.videos.length > 0),
    [categories, videos],
  );

  const query = searchQuery.trim().toLowerCase();
  const isFiltering = query.length > 0 || activeFilterIds.length > 0;
  const catalogResults = useMemo(
    () =>
      videos.filter((v) => {
        const matchesQuery =
          query.length === 0 ||
          v.title.toLowerCase().includes(query) ||
          v.categoryIds.some((id) =>
            (categories.find((c) => c.id === id)?.name.toLowerCase() ?? "").includes(query),
          );
        const matchesTags = activeFilterIds.every((id) => v.categoryIds.includes(id));
        return matchesQuery && matchesTags;
      }),
    [videos, categories, query, activeFilterIds],
  );

  const editingVideo = videos.find((v) => v.id === editingVideoId) ?? null;
  const playingVideo = videos.find((v) => v.id === playingVideoId) ?? null;

  let pageTitle = "Início";
  if (view === "tags") pageTitle = "Categorias & Tags";

  if (restoring) {
    return (
      <div className="empty-state">
        <p className="panel-hint">Carregando...</p>
      </div>
    );
  }

  if (!libraryPath) {
    return (
      <div className="empty-state">
        <h1 className="brand-wordmark-lg">Marquee</h1>
        <div className="empty-state-card">
          <LibraryPicker libraryPath={libraryPath} onLibraryReady={handleLibraryReady} />
          {error && <p className="error-text">{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell-layout">
      <Sidebar
        view={view}
        activeFilterIds={activeFilterIds}
        pinnedCategories={pinnedCategories}
        libraryPath={libraryPath}
        onGoHome={goHome}
        onSelectFilter={selectFilter}
        onOpenTags={openTags}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="main-area">
        <header className="main-header">
          <h1>{pageTitle}</h1>
          {view === "home" && (
            <div className="catalog-toolbar">
              <div className="catalog-toolbar-row">
                <input
                  className="input search-input"
                  type="text"
                  placeholder="Buscar por título ou tag..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                <CategoryFilterDropdown
                  categories={categories}
                  selectedIds={activeFilterIds}
                  onToggle={toggleFilterTag}
                />
                {isFiltering && (
                  <span className="panel-hint">{catalogResults.length} título(s)</span>
                )}
              </div>
            </div>
          )}
          {view === "tags" && (
            <p className="panel-hint">
              Favorite uma tag com a estrela para fixá-la como menu no catálogo
            </p>
          )}
        </header>

        <div className="main-content">
          {error && <p className="error-text">{error}</p>}

          {view === "home" && isFiltering && (
            <>
              {catalogResults.length === 0 && (
                <p className="panel-hint">Nenhum resultado encontrado.</p>
              )}
              <div className="poster-grid">
                {catalogResults.map((video) => (
                  <PosterCard
                    key={video.id}
                    id={video.id}
                    title={video.title}
                    imageSrc={videoImageSrc(libraryPath, video)}
                    onClick={() => setPlayingVideoId(video.id)}
                    onEditTags={() => setEditingVideoId(video.id)}
                  />
                ))}
              </div>
            </>
          )}

          {view === "home" && !isFiltering && (
            <>
              {continueWatching.length > 0 && (
                <Shelf
                  title="Continuar assistindo"
                  videos={continueWatching}
                  libraryPath={libraryPath}
                  onPlay={setPlayingVideoId}
                  onEditTags={setEditingVideoId}
                />
              )}
              {recentlyAdded.length > 0 && (
                <Shelf
                  title="Todos os vídeos"
                  videos={recentlyAdded}
                  libraryPath={libraryPath}
                  onPlay={setPlayingVideoId}
                  onEditTags={setEditingVideoId}
                />
              )}
              {shelves.map((shelf) => (
                <Shelf
                  key={shelf.category.id}
                  title={shelf.category.name}
                  videos={shelf.videos}
                  libraryPath={libraryPath}
                  onSeeAll={() => selectFilter(shelf.category.id)}
                  onPlay={setPlayingVideoId}
                  onEditTags={setEditingVideoId}
                />
              ))}
              {recentlyAdded.length === 0 && (
                <p className="panel-hint">
                  Nenhum vídeo encontrado ainda. Adicione arquivos em <code>videos/</code>{" "}
                  e abra as Configurações para escanear novamente.
                </p>
              )}
            </>
          )}

          {view === "tags" && (
            <CategoriesManager
              categories={categories}
              countByCategory={countByCategory}
              onCreate={handleCreateCategory}
              onDelete={handleDeleteCategory}
              onToggleFavorite={handleToggleFavorite}
            />
          )}
        </div>
      </main>

      {showSettings && (
        <SettingsDialog
          libraryPath={libraryPath}
          onLibraryReady={handleLibraryReady}
          videoCount={videos.length}
          lastScanLabel={formatScanLabel(lastScanAt)}
          onRescan={() => loadLibraryData(libraryPath)}
          renameCandidates={renameCandidates}
          onConfirmRename={handleConfirmRename}
          onClose={() => setShowSettings(false)}
        />
      )}

      {editingVideo && (
        <VideoTagEditor
          libraryPath={libraryPath}
          video={editingVideo}
          categories={categories}
          onToggleCategory={handleToggleVideoCategory}
          onVideoUpdated={handleVideoUpdated}
          onClose={() => setEditingVideoId(null)}
        />
      )}

      {playingVideo && (
        <PlayerOverlay
          key={playingVideo.id}
          libraryPath={libraryPath}
          video={playingVideo}
          onClose={() => setPlayingVideoId(null)}
        />
      )}
    </div>
  );
}

export default App;
