import { useSyncExternalStore } from "react";

/** Новогодние праздники: с 1 декабря по 14 января (старый Новый год). */
export function isNewYearSeason(date: Date = new Date()): boolean {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 14);
}

/** Снег и Санта: включены, пока их не выключат в настройках. */
export const FESTIVE_STORAGE_KEY = "bindlab-festive";
const listeners = new Set<() => void>();
/** Если localStorage недоступен, выбор живёт до перезагрузки. */
let fallback = true;

function readFestive(): boolean {
  try {
    const saved = localStorage.getItem(FESTIVE_STORAGE_KEY);
    return saved === null ? fallback : saved !== "off";
  } catch {
    return fallback;
  }
}

function toggleFestive(): void {
  const next = !readFestive();
  fallback = next;
  try {
    localStorage.setItem(FESTIVE_STORAGE_KEY, next ? "on" : "off");
  } catch {
    // приватный режим
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useFestiveEffects(): { enabled: boolean; toggle: () => void } {
  const enabled = useSyncExternalStore(subscribe, readFestive, () => false);
  return { enabled, toggle: toggleFestive };
}
