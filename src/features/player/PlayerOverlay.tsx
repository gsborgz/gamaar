import { useEffect, useRef, useState, type MouseEvent } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import {
  getProgress,
  launchVideo,
  seek,
  setVideoWindowBounds,
  setVolume,
  stopPlayback,
  togglePause,
  type PlaybackProgress,
} from "./api";
import type { Video } from "../catalog/types";

interface PlayerOverlayProps {
  libraryPath: string;
  video: Video;
  onClose: () => void;
}

function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? "0" : ""}${r}`;
}

export function PlayerOverlay({ libraryPath, video, onClose }: PlayerOverlayProps) {
  const videoAreaRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState<PlaybackProgress>({
    position: 0,
    duration: 0,
    paused: false,
    running: false,
  });
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  // Lança o mpv ao abrir. O "tela preta ao pausar" do teste anterior era na
  // verdade a janela do vídeo ficando atrás da principal (falta de
  // `.parent()` no lado Rust, já corrigido) - não precisa mais evitar
  // reposicionar com frequência, então volta a acompanhar mover/redimensionar
  // "ao vivo", com o polling de 500ms só como rede de segurança.
  useEffect(() => {
    let active = true;
    let lastBounds = "";
    const win = getCurrentWindow();

    launchVideo(libraryPath, video.id).catch((err) => setError(String(err)));

    async function syncBounds() {
      if (!videoAreaRef.current) return;
      const [pos, scale] = await Promise.all([win.innerPosition(), win.scaleFactor()]);
      const rect = videoAreaRef.current.getBoundingClientRect();
      const x = Math.round(pos.x + rect.left * scale);
      const y = Math.round(pos.y + rect.top * scale);
      const width = Math.round(rect.width * scale);
      const height = Math.round(rect.height * scale);
      const key = `${x},${y},${width},${height}`;
      if (key === lastBounds || width <= 0 || height <= 0) return;
      lastBounds = key;
      await setVideoWindowBounds(x, y, width, height).catch(() => {});
    }

    syncBounds();
    const resizeObserver = new ResizeObserver(syncBounds);
    if (videoAreaRef.current) resizeObserver.observe(videoAreaRef.current);
    const unlistenResized = win.onResized(syncBounds);
    const unlistenMoved = win.onMoved(syncBounds);

    // O bounds da janela ja e mantido em dia pelo ResizeObserver + onResized
    // + onMoved acima (evento real, nao precisa de poll); esse interval so
    // cobre o progresso do mpv, que não tem como ser "empurrado" via evento.
    const interval = setInterval(async () => {
      if (!active) return;
      try {
        const next = await getProgress();
        if (active) setProgress(next);
      } catch {
        // poll transitório falhando (ex: mpv ainda subindo) — ignora
      }
    }, 500);

    const unlistenEnded = listen("player://ended", () => onClose());

    return () => {
      active = false;
      clearInterval(interval);
      resizeObserver.disconnect();
      unlistenResized.then((unlisten) => unlisten());
      unlistenMoved.then((unlisten) => unlisten());
      unlistenEnded.then((unlisten) => unlisten());
      stopPlayback().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.id]);

  async function handleTogglePlay() {
    try {
      const paused = await togglePause();
      setProgress((prev) => ({ ...prev, paused }));
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleSeekClick(event: MouseEvent<HTMLDivElement>) {
    if (!progress.duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    const target = Math.max(0, Math.min(progress.duration, ratio * progress.duration));
    try {
      await seek(target);
      setProgress((prev) => ({ ...prev, position: target }));
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleToggleMute() {
    try {
      await setVolume(muted ? 100 : 0);
      setMuted((prev) => !prev);
    } catch (err) {
      setError(String(err));
    }
  }

  async function handleToggleFullscreen() {
    const win = getCurrentWindow();
    const isFullscreen = await win.isFullscreen();
    await win.setFullscreen(!isFullscreen);
  }

  const progressPercent =
    progress.duration > 0 ? (progress.position / progress.duration) * 100 : 0;

  return (
    <div className="player-overlay">
      <div className="player-topbar">
        <button
          type="button"
          className="player-back-btn"
          onClick={onClose}
          aria-label="Voltar"
        >
          ←
        </button>
        <div className="player-title">{video.title}</div>
      </div>

      <div className="player-video-area" ref={videoAreaRef} onClick={handleTogglePlay}>
        {!progress.running && <p className="panel-hint">Carregando reprodução...</p>}
      </div>

      <div className="player-controls">
        <div className="player-progress-track" onClick={handleSeekClick}>
          <div className="player-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="player-controls-row">
          <span className="player-time">
            {formatTime(progress.position)} / {formatTime(progress.duration)}
          </span>
          <button
            type="button"
            className="player-icon-btn"
            onClick={handleTogglePlay}
            aria-label={progress.paused ? "Play" : "Pausar"}
          >
            {progress.paused ? "▶" : "❚❚"}
          </button>
          <button
            type="button"
            className="player-icon-btn"
            onClick={handleToggleMute}
            aria-label={muted ? "Ativar som" : "Mudo"}
          >
            {muted ? "🔇" : "🔊"}
          </button>
          <div style={{ flex: 1 }} />
          <button
            type="button"
            className="player-icon-btn"
            onClick={handleToggleFullscreen}
            aria-label="Tela cheia"
          >
            ⛶
          </button>
        </div>
        {error && <p className="error-text">{error}</p>}
      </div>
    </div>
  );
}
