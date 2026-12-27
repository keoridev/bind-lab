import { type RefObject, useEffect } from "react";

/**
 * Щёлкнули мимо поля, а печатают дальше: возвращаем курсор до того, как буква появится.
 * Чужое поле, открытое окно и сочетания клавиш не трогаем.
 */
export function useTypeAnywhere(root: RefObject<HTMLElement | null>, enabled = true): void {
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === " ") return;
      const at = document.activeElement;
      if (at?.matches("input, textarea, select, [contenteditable=true]") || at?.closest("[role=dialog]")) return;
      root.current?.querySelector<HTMLInputElement>("input[type=text]:not(:disabled)")?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [root, enabled]);
}
