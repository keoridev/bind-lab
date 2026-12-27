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

const COUNTED_KEY = profileKey("bindlab-class-counted");

/** Игрушки складываются, поэтому после F5 на итогах тот же раунд второй раз не считаем. */
export function countOnce(mark: string): boolean {
  try {
    const raw = JSON.parse(localStorage.getItem(COUNTED_KEY) ?? "[]") as unknown;
    const list = Array.isArray(raw) ? raw : [];
    if (list.includes(mark)) return false;
    localStorage.setItem(COUNTED_KEY, JSON.stringify([...list.slice(-19), mark]));
  } catch {
    // без хранилища считаем как есть
  }
  return true;
}
