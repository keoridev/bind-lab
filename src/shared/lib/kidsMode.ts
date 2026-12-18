import { useCallback, useSyncExternalStore } from "react";

/** Ключ localStorage с детским режимом. Тот же ключ читает inline-скрипт в index.html. */
export const KIDS_MODE_STORAGE_KEY = "bindlab_kids_mode";

const listeners = new Set<() => void>();

/** Сохранённое состояние; любое значение кроме "on" считается выключенным. */
export function readStoredKidsMode(): boolean {
  try {
    return localStorage.getItem(KIDS_MODE_STORAGE_KEY) === "on";
  } catch {
    return false;
  }
}

/** Применяет режим к <html> (`data-mode="kids"`) и запоминает выбор. */
export function applyKidsMode(on: boolean): void {
  const root = document.documentElement;
  if (on) root.dataset.mode = "kids";
  else delete root.dataset.mode;
  try {
    localStorage.setItem(KIDS_MODE_STORAGE_KEY, on ? "on" : "off");
  } catch {
    // без сохранения режим просто не запомнится между визитами
  }
  listeners.forEach((listener) => listener());
}

function getSnapshot(): boolean {
  return document.documentElement.dataset.mode === "kids";
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useKidsMode(): {
  kidsMode: boolean;
  toggleKidsMode: () => void;
} {
  const kidsMode = useSyncExternalStore(subscribe, getSnapshot, () => false);
  const toggleKidsMode = useCallback(() => applyKidsMode(!getSnapshot()), []);
  return { kidsMode, toggleKidsMode };
}
