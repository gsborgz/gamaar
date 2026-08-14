export interface Progress {
  position: number;
  duration: number;
  completed: boolean;
  lastPlayedAt: string | null;
}

export interface Video {
  id: string;
  path: string;
  title: string;
  image: string | null;
  categoryIds: string[];
  status: "ok" | "missing";
  addedAt: string;
  fileSize: number;
  progress: Progress;
}
