/** Шаг масштаба для клавиши: ±10 или 0 (сброс); null — не клавиша масштаба. */
export function zoomStepForCode(code: string): number | null {
  if (code === "Equal" || code === "NumpadAdd") return 10;
  if (code === "Minus" || code === "NumpadSubtract") return -10;
  if (code === "Digit0" || code === "Numpad0") return 0;
  return null;
}

export function applyZoom(current: number, step: number): { zoom: number; reset: boolean } {
  if (step === 0) return { zoom: 100, reset: true };
  return { zoom: Math.min(200, Math.max(50, current + step)), reset: false };
}
