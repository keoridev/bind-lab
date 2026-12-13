import type { TopicKey } from "./schema";

/**
 * Цвет каждого модуля — ребёнок узнаёт тему по цвету.
 * Классы записаны целиком, чтобы Tailwind их нашёл при сборке.
 */
export const TOPIC_COLOR_CLASSES: Record<
  TopicKey,
  { text: string; bg: string; border: string; dot: string }
> = {
  typing: {
    text: "text-topic-typing",
    bg: "bg-topic-typing/15",
    border: "border-topic-typing/40",
    dot: "bg-topic-typing",
  },
  notepad: {
    text: "text-topic-notepad",
    bg: "bg-topic-notepad/15",
    border: "border-topic-notepad/40",
    dot: "bg-topic-notepad",
  },
  windows: {
    text: "text-topic-windows",
    bg: "bg-topic-windows/15",
    border: "border-topic-windows/40",
    dot: "bg-topic-windows",
  },
  browser: {
    text: "text-topic-browser",
    bg: "bg-topic-browser/15",
    border: "border-topic-browser/40",
    dot: "bg-topic-browser",
  },
  mouse: {
    text: "text-topic-mouse",
    bg: "bg-topic-mouse/15",
    border: "border-topic-mouse/40",
    dot: "bg-topic-mouse",
  },
  touchpad: {
    text: "text-topic-touchpad",
    bg: "bg-topic-touchpad/15",
    border: "border-topic-touchpad/40",
    dot: "bg-topic-touchpad",
  },
};
