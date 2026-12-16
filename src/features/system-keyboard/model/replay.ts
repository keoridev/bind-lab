import { toKeyboardEventInit } from "./normalize";
import type { SystemKeyEvent } from "./types";

const replayed = new WeakSet<Event>();

/** Событие создано нами из системного хука (а не пришло от браузера). */
export function isReplayedEvent(event: Event): boolean {
  return replayed.has(event);
}

/**
 * Перехваченное на уровне Windows нажатие до WebView не доходит. Чтобы тренажёры
 * (Windows, Браузер, Блокнот), которые слушают `window.keydown`, работали без изменений,
 * повторяем его в странице как обычное событие клавиатуры.
 * Непрехваченные нажатия браузер доставит сам — их не дублируем.
 */
export function replayIntoPage(event: SystemKeyEvent): boolean {
  if (event.source !== "system" || !event.prevented) return false;
  const target =
    document.activeElement instanceof HTMLElement ? document.activeElement : document.body;
  const domEvent = new KeyboardEvent(event.type, toKeyboardEventInit(event));
  replayed.add(domEvent);
  target.dispatchEvent(domEvent);
  return true;
}
