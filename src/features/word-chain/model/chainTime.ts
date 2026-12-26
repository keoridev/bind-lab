export const TIME_MIN_SEC = 30;
export const TIME_MAX_SEC = 600;
export const TIME_STEP_SEC = 15;
export const TIME_DEFAULT_SEC = 90;
export const TIME_PRESETS_SEC = [60, 120, 180, 300] as const;

const KEY = "bindlab-chain-time";

/** Приводит к шагу и границам; мусор — к обычному времени. */
export function clampTime(sec: number): number {
  if (!Number.isFinite(sec)) return TIME_DEFAULT_SEC;
  const stepped = Math.round(sec / TIME_STEP_SEC) * TIME_STEP_SEC;
  return Math.min(TIME_MAX_SEC, Math.max(TIME_MIN_SEC, stepped));
}

/** «45 сек», «2 мин», «1 мин 30 сек». */
export function formatTimeChoice(sec: number): string {
  const min = Math.floor(sec / 60);
  const rest = sec % 60;
  return [min > 0 && `${min} мин`, rest > 0 && `${rest} сек`].filter(Boolean).join(" ");
}

export function readTimeChoice(): number {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === null ? TIME_DEFAULT_SEC : clampTime(Number(saved));
  } catch {
    return TIME_DEFAULT_SEC;
  }
}

export function saveTimeChoice(sec: number): void {
  try {
    localStorage.setItem(KEY, String(sec));
  } catch {
    // запомним в следующий раз
  }
}
