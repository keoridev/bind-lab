/** Лучшее время прохождения уровней: id уровня → мс. */
export type LevelRecords = Record<string, number>;

/** Дольше — значит, уровень оставили открытым и ушли: такое время не записываем. */
export const RECORD_MAX_MS = 30 * 60_000;

export interface RecordResult {
  timeMs: number;
  /** Прошлый рекорд; null — уровень раньше на время не проходили. */
  previousMs: number | null;
  isRecord: boolean;
}

export function isValidRecordTime(ms: unknown): ms is number {
  return typeof ms === "number" && Number.isFinite(ms) && ms > 0 && ms <= RECORD_MAX_MS;
}

export function compareWithRecord(
  records: LevelRecords,
  levelId: string,
  timeMs: number
): RecordResult {
  const previousMs = records[levelId] ?? null;
  // Сравниваем десятые доли: «новый рекорд 9,8 с, было 9,8 с» выглядит ошибкой
  const tenths = (ms: number) => Math.round(ms / 100);
  return {
    timeMs,
    previousMs,
    isRecord: previousMs === null || tenths(timeMs) < tenths(previousMs),
  };
}

export function sanitizeLevelRecords(
  raw: unknown,
  isKnown: (id: string) => boolean
): LevelRecords {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(
    Object.entries(raw as Record<string, unknown>).filter(
      (e): e is [string, number] => isKnown(e[0]) && isValidRecordTime(e[1])
    )
  );
}

/** «9,8 с», «1 мин 05 с». */
export function formatRecordTime(ms: number): string {
  const tenths = Math.round(ms / 100);
  if (tenths < 600) return `${(tenths / 10).toFixed(1).replace(".", ",")} с`;
  const sec = Math.round(ms / 1000);
  return `${Math.floor(sec / 60)} мин ${String(sec % 60).padStart(2, "0")} с`;
}
