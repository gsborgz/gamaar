import { invoke } from "@tauri-apps/api/core";
import type { Video } from "../catalog/types";

export function listVideos(libraryPath: string): Promise<Video[]> {
  return invoke<Video[]>("list_videos", { libraryPath });
}

export function setVideoCategories(
  libraryPath: string,
  videoId: string,
  categoryIds: string[],
): Promise<Video> {
  return invoke<Video>("set_video_categories", { libraryPath, videoId, categoryIds });
}

export function setVideoTitle(
  libraryPath: string,
  videoId: string,
  title: string,
): Promise<Video> {
  return invoke<Video>("set_video_title", { libraryPath, videoId, title });
}

/** Abre o seletor nativo de arquivo; retorna null se o usuário cancelar. */
export function setVideoImage(libraryPath: string, videoId: string): Promise<Video | null> {
  return invoke<Video | null>("set_video_image", { libraryPath, videoId });
}
