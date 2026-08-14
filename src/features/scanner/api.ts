import { invoke } from "@tauri-apps/api/core";
import type { Video } from "../catalog/types";

export interface RenameCandidate {
  missingVideoId: string;
  missingPath: string;
  newPath: string;
  fileSize: number;
}

export interface ScanResult {
  added: Video[];
  markedMissing: Video[];
  renameCandidates: RenameCandidate[];
}

export function scanLibrary(libraryPath: string): Promise<ScanResult> {
  return invoke<ScanResult>("scan_library", { libraryPath });
}

export function confirmRename(
  libraryPath: string,
  videoId: string,
  newPath: string,
): Promise<Video> {
  return invoke<Video>("confirm_rename", {
    libraryPath,
    videoId,
    newPath,
  });
}
