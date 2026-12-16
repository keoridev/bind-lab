import {
  BookOpen,
  CirclePlay,
  Compass,
  Globe,
  GraduationCap,
  History,
  Megaphone,
  Newspaper,
  NotebookPen,
  Search,
  VenetianMask,
  type LucideIcon,
} from "lucide-react";

export const HISTORY_URL = "bind://history";
export const INCOGNITO_URL = "incognito://new";
export const START_URL = "https://start.local";

export interface Favicon {
  Icon: LucideIcon;
  tone: string;
}

const BY_HOST: [string, Favicon][] = [
  ["docs.dev", { Icon: BookOpen, tone: "text-topic-windows-ink" }],
  ["school.local", { Icon: GraduationCap, tone: "text-accent-soft" }],
  ["news.local", { Icon: Newspaper, tone: "text-warning" }],
  ["video.edu", { Icon: CirclePlay, tone: "text-error" }],
  ["ads.local", { Icon: Megaphone, tone: "text-error" }],
  ["search.local", { Icon: Search, tone: "text-text-secondary" }],
  ["notes.edu", { Icon: NotebookPen, tone: "text-success" }],
  // Общий учебный домен — последним, чтобы не перебить video.edu и notes.edu
  ["edu", { Icon: GraduationCap, tone: "text-accent-soft" }],
];

/** Значок сайта для вкладки и закладок. */
export function faviconFor(url: string): Favicon {
  if (!url || url === START_URL) return { Icon: Compass, tone: "text-accent-soft" };
  if (url === HISTORY_URL) return { Icon: History, tone: "text-text-secondary" };
  if (url === INCOGNITO_URL) return { Icon: VenetianMask, tone: "text-text-secondary" };
  return BY_HOST.find(([host]) => url.includes(host))?.[1] ?? { Icon: Globe, tone: "text-text-muted" };
}

/** Адрес без протокола — так его показывает адресная строка. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "");
}
