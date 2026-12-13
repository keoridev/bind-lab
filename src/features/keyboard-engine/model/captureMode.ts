import type { TopicLevel } from "@/entities/level";

/**
 * Нужен ли «режим тренажёра» — полный экран + Keyboard Lock, чтобы Windows и браузер
 * не забирали сочетание себе (Win + E открывает настоящий Проводник, Ctrl + W закрывает вкладку).
 */
export function needsCaptureMode(level: TopicLevel): boolean {
  if (level.topic === "windows" || level.topic === "browser") return true;
  return level.keys.some((k) => k.id === "meta");
}

type KeyboardLockNavigator = Navigator & {
  keyboard?: { lock?: (keyCodes?: string[]) => Promise<void>; unlock?: () => void };
};

export function isKeyboardLockSupported(): boolean {
  const nav = navigator as KeyboardLockNavigator;
  return typeof nav.keyboard?.lock === "function";
}

/**
 * Разворачивает страницу на весь экран и забирает ВСЕ клавиши, включая Win, Alt + Tab, Ctrl + W.
 * Возвращает true, если клавиши удалось захватить (Chrome / Edge). Выход — зажать Esc.
 */
export async function enterCaptureMode(): Promise<boolean> {
  if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
  const nav = navigator as KeyboardLockNavigator;
  if (typeof nav.keyboard?.lock !== "function") return false;
  try {
    await nav.keyboard.lock();
    return true;
  } catch {
    return false;
  }
}

export async function exitCaptureMode(): Promise<void> {
  const nav = navigator as KeyboardLockNavigator;
  nav.keyboard?.unlock?.();
  if (document.fullscreenElement) await document.exitFullscreen();
}
