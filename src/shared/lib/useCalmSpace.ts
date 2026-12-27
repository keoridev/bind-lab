import { useEffect } from "react";

/**
 * Игра кончилась на последней букве, а рука по привычке жмёт ещё и Пробел.
 * Поля уже нет, и Пробел листает страницу мимо итога. Пару секунд его не слушаем.
 */
export function useCalmSpace(finished: boolean): void {
  useEffect(() => {
    if (!finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " && document.activeElement === document.body) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    const stop = window.setTimeout(() => window.removeEventListener("keydown", onKey), 2000);
    return () => {
      window.clearTimeout(stop);
      window.removeEventListener("keydown", onKey);
    };
  }, [finished]);
}
