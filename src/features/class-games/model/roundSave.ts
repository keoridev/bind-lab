import { profileKey } from "@/shared/lib";

const KEY = profileKey("bindlab-class-round");

/** Что ребёнок уже успел в этом раунде: после F5 или обрыва связи продолжает, а не начинает сначала. */
export function readRound<T>(key: string): { score: number; data: T } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as { key?: string; score?: number; data?: T } | null;
    return raw?.key === key && typeof raw.score === "number" ? { score: raw.score, data: raw.data as T } : null;
  } catch {
    return null;
  }
}

export function writeRound(key: string, score: number, data: unknown): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ key, score, data }));
  } catch {
    // без хранилища после F5 раунд начнётся с нуля
  }
}
