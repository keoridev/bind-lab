import type { TopicKey } from "./schema";

/**
 * Цвет каждого модуля — ребёнок узнаёт тему по цвету.
 * Классы записаны целиком, чтобы Tailwind их нашёл при сборке.
 */
export const TOPIC_COLOR_CLASSES: Record<
  TopicKey,
  { text: string; bg: string; border: string; dot: string; cssVar: string }
> = {
  typing: {
    text: "text-topic-typing-ink",
    bg: "bg-topic-typing/15",
    border: "border-topic-typing/40",
    dot: "bg-topic-typing",
    cssVar: "var(--bl-topic-typing)",
  },
  notepad: {
    text: "text-topic-notepad-ink",
    bg: "bg-topic-notepad/15",
    border: "border-topic-notepad/40",
    dot: "bg-topic-notepad",
    cssVar: "var(--bl-topic-notepad)",
  },
  windows: {
    text: "text-topic-windows-ink",
    bg: "bg-topic-windows/15",
    border: "border-topic-windows/40",
    dot: "bg-topic-windows",
    cssVar: "var(--bl-topic-windows)",
  },
  browser: {
    text: "text-topic-browser-ink",
    bg: "bg-topic-browser/15",
    border: "border-topic-browser/40",
    dot: "bg-topic-browser",
    cssVar: "var(--bl-topic-browser)",
  },
  mouse: {
    text: "text-topic-mouse-ink",
    bg: "bg-topic-mouse/15",
    border: "border-topic-mouse/40",
    dot: "bg-topic-mouse",
    cssVar: "var(--bl-topic-mouse)",
  },
  fixcode: {
    text: "text-topic-fixcode-ink",
    bg: "bg-topic-fixcode/15",
    border: "border-topic-fixcode/40",
    dot: "bg-topic-fixcode",
    cssVar: "var(--bl-topic-fixcode)",
  },
  touchpad: {
    text: "text-topic-touchpad-ink",
    bg: "bg-topic-touchpad/15",
    border: "border-topic-touchpad/40",
    dot: "bg-topic-touchpad",
    cssVar: "var(--bl-topic-touchpad)",
  },
};
