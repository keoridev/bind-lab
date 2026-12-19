import { useCallback, useSyncExternalStore } from "react";

/**
 * Ключ localStorage с режимом для детей. Тот же ключ читает inline-скрипт в index.html.
 * Значения: "on" — «Малыш» (data-mode="kids"), "teen" — «Школьник» (data-mode="teen"), иначе выключено.
 */
export const KIDS_MODE_STORAGE_KEY = "bindlab_kids_mode";

export type KidsVariant = "off" | "kids" | "teen";

const listeners = new Set<() => void>();

const TO_STORAGE: Record<KidsVariant, string> = {
  off: "off",
  kids: "on",
  teen: "teen",
};

export function readStoredKidsVariant(): KidsVariant {
  try {
    const value = localStorage.getItem(KIDS_MODE_STORAGE_KEY);
    return value === "on" ? "kids" : value === "teen" ? "teen" : "off";
  } catch {
    return "off";
  }
}

/** Совместимость: включён ли любой детский режим. */
export function readStoredKidsMode(): boolean {
  return readStoredKidsVariant() !== "off";
}

/** Применяет вариант к <html> (`data-mode`) и запоминает выбор. */
export function applyKidsVariant(variant: KidsVariant): void {
  const root = document.documentElement;
  if (variant === "off") delete root.dataset.mode;
  else root.dataset.mode = variant;
  try {
    localStorage.setItem(KIDS_MODE_STORAGE_KEY, TO_STORAGE[variant]);
  } catch {
    // без сохранения режим просто не запомнится между визитами
  }
  listeners.forEach((listener) => listener());
}

export function applyKidsMode(on: boolean): void {
  applyKidsVariant(on ? "kids" : "off");
}

function getSnapshot(): KidsVariant {
  const mode = document.documentElement.dataset.mode;
  return mode === "kids" || mode === "teen" ? mode : "off";
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Какой вариант включать кнопкой в шапке, когда режим выключен. */
let lastVariant: Exclude<KidsVariant, "off"> = "teen";

export function useKidsMode(): {
  /** Включён любой из детских режимов. */
  kidsMode: boolean;
  variant: KidsVariant;
  setVariant: (variant: KidsVariant) => void;
  toggleKidsMode: () => void;
} {
  const variant = useSyncExternalStore<KidsVariant>(subscribe, getSnapshot, () => "off");
  const setVariant = useCallback((next: KidsVariant) => {
    if (next !== "off") lastVariant = next;
    applyKidsVariant(next);
  }, []);
  const toggleKidsMode = useCallback(() => {
    const current = getSnapshot();
    if (current !== "off") lastVariant = current;
    applyKidsVariant(current === "off" ? lastVariant : "off");
  }, []);
  return { kidsMode: variant !== "off", variant, setVariant, toggleKidsMode };
}
