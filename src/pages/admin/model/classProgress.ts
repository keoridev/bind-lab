import {
  ALL_TOPIC_KEYS,
  COURSE_TOPICS,
  LEVELS_BY_TOPIC,
  TOPIC_META,
  type TopicKey,
} from "@/entities/level";
import { getLocalDateKey, sanitizePersistedSession } from "@/entities/session";
import { cleanPlayerName, isRealPlayerName } from "@/shared/lib";

/** Столько ошибок или минут на одном уроке — повод подойти к ребёнку. Уроки рассчитаны на 1–2 минуты. */
export const STUCK_MISTAKES = 5;
export const STUCK_MINUTES = 5;

export interface StudentView {
  /** Пройдено в каждом разделе курса. */
  done: Partial<Record<TopicKey, number>>;
  total: number;
  /** Урок, на котором ученик сейчас: «Печать: Средний ряд». */
  current: string | null;
  /** Почему стоит подойти: «Не получается, уже 7 мин». null — всё в порядке. */
  stuck: string | null;
}

const LEVELS = new Map(
  ALL_TOPIC_KEYS.flatMap((topic) => LEVELS_BY_TOPIC[topic].map((l) => [l.id, { topic, title: l.title }] as const))
);

export function readStudent(progress: unknown): StudentView {
  const done = new Set(sanitizePersistedSession(progress).completedLevelIds ?? []);
  const counts: StudentView["done"] = {};
  for (const topic of COURSE_TOPICS) {
    counts[topic] = LEVELS_BY_TOPIC[topic].filter((l) => done.has(l.id)).length;
  }
  const raw = (progress as { current?: { levelId?: unknown; mistakes?: unknown; ms?: unknown } } | null)?.current;
  const id = String(raw?.levelId ?? "");
  const level = LEVELS.get(id);
  const mistakes = typeof raw?.mistakes === "number" ? raw.mistakes : 0;
  const minutes = typeof raw?.ms === "number" ? Math.floor(raw.ms / 60_000) : 0;
  const reason =
    minutes >= STUCK_MINUTES
      ? `уже ${minutes} мин`
      : mistakes >= STUCK_MISTAKES
        ? `ошибок: ${mistakes}`
        : null;
  return {
    done: counts,
    total: COURSE_TOPICS.reduce((n, t) => n + (counts[t] ?? 0), 0),
    current: level ? `${TOPIC_META[level.topic].title}: ${level.title}` : null,
    stuck: level && !done.has(id) && reason ? `Не получается, ${reason}` : null,
  };
}

/** Имена из поля: по одному в строке или через запятую. Повторы и пустые отбрасывает. */
export function parseNames(
  text: string,
  existing: readonly string[]
): { names: string[]; repeated: string[]; bad: string[] } {
  const seen = new Set(existing.map((n) => n.trim().toLowerCase()));
  const out = { names: [] as string[], repeated: [] as string[], bad: [] as string[] };
  for (const part of text.split(/[\n,;]+/)) {
    const full = part.replace(/\s+/g, " ").trim();
    if (!full) continue;
    const name = cleanPlayerName(full);
    if (name !== full || !isRealPlayerName(name)) out.bad.push(full);
    else if (seen.has(name.toLowerCase())) out.repeated.push(name);
    else {
      seen.add(name.toLowerCase());
      out.names.push(name);
    }
  }
  return out;
}

/** «сегодня», «вчера», «5 дней назад» или «ещё не было». */
export function lastSeen(iso: string | null, now = new Date()): string {
  if (!iso) return "ещё не было";
  const day = (d: Date) => Date.parse(`${getLocalDateKey(d)}T00:00:00Z`) / 86_400_000;
  const days = day(now) - day(new Date(iso));
  if (days <= 0) return "сегодня";
  if (days === 1) return "вчера";
  const tens = days % 100;
  const ones = days % 10;
  const word =
    tens >= 11 && tens <= 14 ? "дней" : ones === 1 ? "день" : ones >= 2 && ones <= 4 ? "дня" : "дней";
  return `${days} ${word} назад`;
}
