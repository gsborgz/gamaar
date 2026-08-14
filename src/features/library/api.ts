import { invoke } from "@tauri-apps/api/core";

export interface LibraryStatus {
  path: string;
  videosDirCreated: boolean;
  imagesDirCreated: boolean;
  catalogCreated: boolean;
}

export function chooseLibraryFolder(): Promise<string | null> {
  return invoke<string | null>("choose_library_folder");
}

export function bootstrapLibrary(path: string): Promise<LibraryStatus> {
  return invoke<LibraryStatus>("bootstrap_library", { path });
}

export function getLastLibraryPath(): Promise<string | null> {
  return invoke<string | null>("get_last_library_path");
}

export function setLastLibraryPath(path: string): Promise<void> {
  return invoke("set_last_library_path", { path });
}
