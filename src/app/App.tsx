import { useEffect, useState } from "react";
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
  const [activeFilterId, setActiveFilterId] = useState<string | null>(null);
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
    await confirmRename(libraryPath, candidate.missingVideoId, candidate.newPath);
    setRenameCandidates((prev) =>
      prev.filter((c) => c.missingVideoId !== candidate.missingVideoId),
    );
    setVideos(await listVideos(libraryPath));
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
    setActiveFilterId(null);
  }
  function selectFilter(id: string) {
    setView("filtered");
    setActiveFilterId(id);
  }
  function openSearch() {
    setView("search");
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
    if (activeFilterId === id) goHome();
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

  const pinnedCategories = categories.filter((c) => c.favorite);
  const countByCategory = Object.fromEntries(
    categories.map((c) => [c.id, videos.filter((v) => v.categoryIds.includes(c.id)).length]),
  );

  const continueWatching = videos.filter(
    (v) => v.progress.position > 0 && !v.progress.completed,
  );
  const recentlyAdded = [...videos].sort((a, b) => (a.addedAt < b.addedAt ? 1 : -1));
  const shelves = categories
    .map((category) => ({
      category,
      videos: videos.filter((v) => v.categoryIds.includes(category.id)),
    }))
    .filter((shelf) => shelf.videos.length > 0);

  const activeFilterCategory = categories.find((c) => c.id === activeFilterId) ?? null;
  const filteredVideos = activeFilterId
    ? videos.filter((v) => v.categoryIds.includes(activeFilterId))
    : [];

  const query = searchQuery.trim().toLowerCase();
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name.toLowerCase()]));
  const searchResults = query
    ? videos.filter(
        (v) =>
          v.title.toLowerCase().includes(query) ||
          v.categoryIds.some((id) => (categoryNameById.get(id) ?? "").includes(query)),
      )
    : [];

  const editingVideo = videos.find((v) => v.id === editingVideoId) ?? null;
  const playingVideo = videos.find((v) => v.id === playingVideoId) ?? null;

  let pageTitle = "Início";
  if (view === "filtered") pageTitle = activeFilterCategory?.name ?? "";
  else if (view === "search") pageTitle = "Buscar";
  else if (view === "tags") pageTitle = "Categorias & Tags";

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
        activeFilterId={activeFilterId}
        pinnedCategories={pinnedCategories}
        libraryPath={libraryPath}
        onGoHome={goHome}
        onSelectFilter={selectFilter}
        onOpenSearch={openSearch}
        onOpenTags={openTags}
        onOpenSettings={() => setShowSettings(true)}
      />

      <main className="main-area">
        <header className="main-header">
          <h1>{pageTitle}</h1>
          {view === "filtered" && (
            <p className="panel-hint">{filteredVideos.length} título(s)</p>
          )}
          {view === "tags" && (
            <p className="panel-hint">
              Favorite uma tag com a estrela para fixá-la como menu no catálogo
            </p>
          )}
        </header>

        <div className="main-content">
          {error && <p className="error-text">{error}</p>}

          {view === "home" && (
            <>
              {continueWatching.length > 0 && (
                <Shelf
                  title="Continuar assistindo"
                  videos={continueWatching}
                  onPlay={setPlayingVideoId}
                  onEditTags={setEditingVideoId}
                />
              )}
              {recentlyAdded.length > 0 && (
                <Shelf
                  title="Todos os vídeos"
                  videos={recentlyAdded}
                  onPlay={setPlayingVideoId}
                  onEditTags={setEditingVideoId}
                />
              )}
              {shelves.map((shelf) => (
                <Shelf
                  key={shelf.category.id}
                  title={shelf.category.name}
                  videos={shelf.videos}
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

          {view === "filtered" && (
            <div className="poster-grid">
              {filteredVideos.map((video) => (
                <PosterCard
                  key={video.id}
                  id={video.id}
                  title={video.title}
                  onClick={() => setPlayingVideoId(video.id)}
                  onEditTags={() => setEditingVideoId(video.id)}
                />
              ))}
            </div>
          )}

          {view === "search" && (
            <>
              <input
                className="input search-input"
                type="text"
                placeholder="Buscar por título ou tag..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                autoFocus
              />
              {query.length === 0 && (
                <p className="panel-hint">
                  Digite um título ou o nome de uma tag para buscar no seu catálogo.
                </p>
              )}
              {query.length > 0 && searchResults.length === 0 && (
                <p className="panel-hint">
                  Nenhum resultado encontrado para &quot;{searchQuery}&quot;.
                </p>
              )}
              <div className="poster-grid">
                {searchResults.map((video) => (
                  <PosterCard
                    key={video.id}
                    id={video.id}
                    title={video.title}
                    onClick={() => setPlayingVideoId(video.id)}
                    onEditTags={() => setEditingVideoId(video.id)}
                  />
                ))}
              </div>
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
          video={editingVideo}
          categories={categories}
          onToggleCategory={handleToggleVideoCategory}
          onClose={() => setEditingVideoId(null)}
        />
      )}

      {playingVideo && (
        <PlayerOverlay
          libraryPath={libraryPath}
          video={playingVideo}
          onClose={() => setPlayingVideoId(null)}
        />
      )}
    </div>
  );
}

export default App;
