import { useCallback, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

/** Ключ localStorage с выбором темы. Тот же ключ читает inline-скрипт в index.html. */
export const THEME_STORAGE_KEY = "bindlab-theme";

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** Сохранённый выбор пользователя или null, если выбора нет либо он испорчен. */
export function readStoredTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

function systemPrefersDark(): boolean {
  try {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches
    );
  } catch {
    return false;
  }
}

/** Тема при запуске: выбор пользователя, иначе тема системы, иначе светлая. */
export function getInitialTheme(): Theme {
  return readStoredTheme() ?? (systemPrefersDark() ? "dark" : "light");
}

const listeners = new Set<() => void>();

/** Применяет тему к <html> и запоминает выбор. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Без сохранения тема просто не запомнится между визитами
  }
  listeners.forEach((listener) => listener());
}

function getCurrentTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return isTheme(value) ? value : getInitialTheme();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme(): { theme: Theme; toggleTheme: () => void } {
  const theme = useSyncExternalStore<Theme>(
    subscribe,
    getCurrentTheme,
    () => "light"
  );
  const toggleTheme = useCallback(() => {
    applyTheme(getCurrentTheme() === "dark" ? "light" : "dark");
  }, []);
  return { theme, toggleTheme };
}
