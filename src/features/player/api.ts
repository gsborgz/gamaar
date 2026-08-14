import { invoke } from "@tauri-apps/api/core";

export interface PlaybackProgress {
  position: number;
  duration: number;
  paused: boolean;
  running: boolean;
}

export function launchVideo(libraryPath: string, videoId: string): Promise<void> {
  return invoke("launch_video", { libraryPath, videoId });
}

export function getProgress(): Promise<PlaybackProgress> {
  return invoke<PlaybackProgress>("get_progress");
}

export function togglePause(): Promise<boolean> {
  return invoke<boolean>("toggle_pause");
}

export function seek(position: number): Promise<void> {
  return invoke("seek", { position });
}

export function setVolume(level: number): Promise<void> {
  return invoke("set_volume", { level });
}

export function setVideoWindowBounds(
  x: number,
  y: number,
  width: number,
  height: number,
): Promise<void> {
  return invoke("set_video_window_bounds", { x, y, width, height });
}

export function stopPlayback(): Promise<void> {
  return invoke("stop");
}
