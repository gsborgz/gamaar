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
