export type MousePart = "lmb" | "rmb" | "wheel" | null;

export const TARGET_POSITIONS = [
  { x: 18, y: 24, size: 54 },
  { x: 68, y: 22, size: 42 },
  { x: 42, y: 62, size: 34 },
  { x: 78, y: 66, size: 26 },
  { x: 24, y: 70, size: 22 },
];

export interface SortFile {
  id: string;
  name: string;
  ext: "png" | "pdf" | "zip";
}

export const INITIAL_SORT_FILES: SortFile[] = [
  { id: "f1", name: "poster.png", ext: "png" },
  { id: "f2", name: "lesson.pdf", ext: "pdf" },
  { id: "f3", name: "backup.zip", ext: "zip" },
  { id: "f4", name: "avatar.png", ext: "png" },
  { id: "f5", name: "report.pdf", ext: "pdf" },
  { id: "f6", name: "project.zip", ext: "zip" },
];

export const BG_LINKS = [
  { id: "l1", title: "Документация по HTML" },
  { id: "l2", title: "Шпаргалка по CSS" },
  { id: "l3", title: "Примеры JavaScript" },
];
