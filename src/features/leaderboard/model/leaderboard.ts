import { ALL_TOPIC_KEYS, LEVELS_BY_TOPIC, type TopicKey } from "@/entities/level";

/** Строка лидерборда: сколько уровней вкладки пройдено и сколько времени на это ушло. */
export interface LeaderboardEntry {
  userId: string;
  topic: TopicKey;
  name: string;
  levels: number;
  timeMs: number;
}

export interface OwnTopicScore {
  topic: TopicKey;
  levels: number;
  timeMs: number;
}

export const NAME_MIN = 2;
export const NAME_MAX = 20;

/** Имя в рейтинге: без лишних пробелов, не длиннее NAME_MAX. Пустая строка — имя не задано. */
export function normalizeLeaderboardName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

export function isValidLeaderboardName(name: string): boolean {
  return name.length >= NAME_MIN && name.length <= NAME_MAX;
}

/**
 * Счёт игрока по каждой вкладке: пройденные уровни и сумма лучших времён.
 * Уровни без рекорда (пройдены до появления рекордов) считаем по среднему времени во вкладке,
 * поэтому повтор уровня улучшает место, а не ухудшает.
 */
export function computeOwnScores(
  completedLevelIds: readonly string[],
  topicElapsedMs: Partial<Record<TopicKey, number>>,
  levelRecords: Readonly<Record<string, number>> = {},
): OwnTopicScore[] {
  const done = new Set(completedLevelIds);
  return ALL_TOPIC_KEYS.map((topic) => {
    const passed = LEVELS_BY_TOPIC[topic].filter((l) => done.has(l.id));
    const elapsed = Math.max(0, topicElapsedMs[topic] ?? 0);
    const best = passed.flatMap((l) => levelRecords[l.id] ?? []);
    const missing = passed.length - best.length;
    const timeMs =
      best.length === 0
        ? elapsed
        : best.reduce((sum, ms) => sum + ms, 0) + (missing * elapsed) / passed.length;
    return { topic, levels: passed.length, timeMs: Math.round(timeMs) };
  }).filter((s) => s.levels > 0 || s.timeMs > 0);
}

/** Выше тот, кто прошёл больше уровней; при равенстве — кто потратил меньше времени. */
export function rankEntries(entries: readonly LeaderboardEntry[]): LeaderboardEntry[] {
  return entries
    .filter((e) => e.levels > 0)
    .slice()
    .sort((a, b) => b.levels - a.levels || a.timeMs - b.timeMs || a.name.localeCompare(b.name, "ru"));
}

/** Время для таблицы: «1 ч 05 мин», «12 мин 05 сек», «45 сек». */
export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h} ч ${String(m).padStart(2, "0")} мин`;
  if (m > 0) return `${m} мин ${String(s).padStart(2, "0")} сек`;
  return `${s} сек`;
}
