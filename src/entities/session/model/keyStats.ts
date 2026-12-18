import { z } from "zod";

/**
 * Статистика по символам: сколько раз клавишу нажали верно и сколько раз ошиблись,
 * отдельно для раскладок RU и EN. Ключ — `RU:а`, `EN:A`, `RU:\n`.
 */
export type KeyLayout = "RU" | "EN";

export interface KeyStat {
  hits: number;
  misses: number;
}

export type KeyStats = Record<string, KeyStat>;

const KEY_ID_RE = /^(RU|EN):[\s\S]$/;
/** Верхняя граница числа записей: хранилище не должно расти бесконечно. */
export const MAX_KEY_STAT_ENTRIES = 300;

const KeyStatSchema = z.object({
  hits: z.number().int().min(0).max(1_000_000),
  misses: z.number().int().min(0).max(1_000_000),
});

export function keyStatId(layout: KeyLayout, ch: string): string {
  return `${layout}:${ch}`;
}

export function splitKeyStatId(id: string): { layout: KeyLayout; ch: string } {
  return { layout: id.slice(0, 2) as KeyLayout, ch: id.slice(3) };
}

/** Оставляет только корректные записи: битый ключ или число не должны ломать остальное. */
export function sanitizeKeyStats(raw: unknown): KeyStats {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: KeyStats = {};
  for (const [id, value] of Object.entries(raw)) {
    if (!KEY_ID_RE.test(id)) continue;
    const parsed = KeyStatSchema.safeParse(value);
    if (parsed.success) out[id] = parsed.data;
  }
  return trimKeyStats(out);
}

function trimKeyStats(stats: KeyStats): KeyStats {
  const ids = Object.keys(stats);
  if (ids.length <= MAX_KEY_STAT_ENTRIES) return stats;
  const keep = ids
    .sort(
      (a, b) =>
        stats[b].hits + stats[b].misses - (stats[a].hits + stats[a].misses)
    )
    .slice(0, MAX_KEY_STAT_ENTRIES);
  return Object.fromEntries(keep.map((id) => [id, stats[id]]));
}

/** Добавляет пачку результатов: `{ символ: { hits, misses } }` для одной раскладки. */
export function mergeKeyStats(
  stats: KeyStats,
  layout: KeyLayout,
  batch: Record<string, KeyStat>
): KeyStats {
  const next = { ...stats };
  for (const [ch, add] of Object.entries(batch)) {
    if (ch.length !== 1 || ch === " ") continue;
    const id = keyStatId(layout, ch);
    const prev = next[id] ?? { hits: 0, misses: 0 };
    next[id] = {
      hits: Math.min(prev.hits + add.hits, 1_000_000),
      misses: Math.min(prev.misses + add.misses, 1_000_000),
    };
  }
  return trimKeyStats(next);
}

export interface WeakKey {
  ch: string;
  hits: number;
  misses: number;
  /** Доля промахов, 0..1. */
  missRate: number;
}

/** Нужно хотя бы столько нажатий и промахов, чтобы считать клавишу слабой, а не случайной. */
export const MIN_ATTEMPTS_FOR_WEAK = 4;
export const MIN_MISSES_FOR_WEAK = 2;

/** Самые проблемные символы раскладки: по доле промахов, затем по их числу. */
export function rankWeakKeys(
  stats: KeyStats,
  layout: KeyLayout,
  limit = 5
): WeakKey[] {
  const weak: WeakKey[] = [];
  for (const [id, s] of Object.entries(stats)) {
    if (!id.startsWith(`${layout}:`)) continue;
    const attempts = s.hits + s.misses;
    if (attempts < MIN_ATTEMPTS_FOR_WEAK || s.misses < MIN_MISSES_FOR_WEAK) {
      continue;
    }
    const { ch } = splitKeyStatId(id);
    if (ch === " ") continue;
    weak.push({ ch, hits: s.hits, misses: s.misses, missRate: s.misses / attempts });
  }
  return weak
    .sort((a, b) => b.missRate - a.missRate || b.misses - a.misses)
    .slice(0, limit);
}
