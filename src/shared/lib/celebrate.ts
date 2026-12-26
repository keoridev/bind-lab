import type { Options } from "canvas-confetti";

const COLORS = ["#d3121d", "#ffffff", "#ff6b73", "#f0a800", "#2f80ed"];

async function fire(options: Options): Promise<void> {
  // jsdom и очень старые браузеры рисовать не умеют: праздник не должен ломать игру
  if (typeof window === "undefined" || typeof Path2D === "undefined") return;
  try {
    const { default: confetti } = await import("canvas-confetti");
    await confetti({ colors: COLORS, disableForReducedMotion: true, zIndex: 70, ...options });
  } catch {
    // не загрузилось — обойдёмся без конфетти
  }
}

/** Хлопушка из точки экрана (доли от 0 до 1). */
export function burst(x: number, y: number, count = 60): void {
  void fire({ particleCount: count, spread: 75, startVelocity: 32, origin: { x, y }, scalar: 0.95 });
}

/** Большой праздник: две хлопушки по краям, а в конце звёзды. */
export function bigParty(): void {
  void fire({ particleCount: 90, angle: 60, spread: 60, origin: { x: 0, y: 0.75 } });
  void fire({ particleCount: 90, angle: 120, spread: 60, origin: { x: 1, y: 0.75 } });
  window.setTimeout(
    () =>
      void fire({ particleCount: 40, spread: 360, startVelocity: 22, shapes: ["star"], scalar: 1.4, origin: { x: 0.5, y: 0.3 } }),
    350
  );
}
