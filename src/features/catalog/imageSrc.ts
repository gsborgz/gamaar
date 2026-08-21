import { convertFileSrc } from "@tauri-apps/api/core";
import type { Video } from "./types";

/** Assume o nome padrão da subpasta de imagens (não é configurável hoje). */
export function videoImageSrc(libraryPath: string, video: Video): string | undefined {
  if (!video.image) return undefined;
  return convertFileSrc(`${libraryPath}/images/${video.image}`);
}
