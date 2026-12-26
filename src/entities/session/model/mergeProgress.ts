import { LEVELS_BY_TOPIC } from "@/entities/level";
import { mergeGameStats, sanitizeGameStats } from "./gameStats";
import { mergeArtbook } from "./artbook";
import type { LevelRecords } from "./levelRecords";
import { sanitizePersistedSession, type SessionState, type SpeedTestRecord } from "./store";

/** Часть прогресса, которая хранится в классе: её видит учитель и она едет за учеником домой. */
export type StudentProgress = Pick<
  SessionState,
  | "activeTopic"
  | "topicIndices"
  | "completedLevelIds"
  | "activityDates"
  | "topicElapsedMs"
  | "levelRecords"
  | "maxCombo"
  | "typingStats"
  | "speedTestRecords"
  | "gameStats"
  | "seenStickers"
  | "secrets"
  | "artbook"
> & {
  /** Уровень, на котором ученик сейчас, сколько на нём ошибок и времени. */
  current: { levelId: string; mistakes: number; ms: number };
};

export function toStudentProgress(s: SessionState): StudentProgress {
  const levelId = LEVELS_BY_TOPIC[s.activeTopic][s.topicIndices[s.activeTopic]]?.id ?? "";
  return {
    activeTopic: s.activeTopic,
    topicIndices: s.topicIndices,
    completedLevelIds: s.completedLevelIds,
    activityDates: s.activityDates,
    topicElapsedMs: s.topicElapsedMs,
    levelRecords: s.levelRecords,
    maxCombo: s.maxCombo,
    typingStats: s.typingStats,
    speedTestRecords: s.speedTestRecords,
    gameStats: s.gameStats,
    seenStickers: s.seenStickers,
    secrets: s.secrets,
    artbook: s.artbook,
    current: {
      levelId,
      mistakes: s.mistakesMap[levelId]?.count ?? 0,
      ms: Math.round(s.levelTimeMs[levelId] ?? 0),
    },
  };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Складывает прогресс из класса с тем, что уже есть на компьютере. Ничего не теряет. */
export function mergeStudentProgress(local: SessionState, raw: unknown): Partial<SessionState> {
  const remote = sanitizePersistedSession(raw);
  const done = [...new Set([...local.completedLevelIds, ...(remote.completedLevelIds ?? [])])];

  const levelRecords: LevelRecords = { ...local.levelRecords };
  for (const [id, ms] of Object.entries(remote.levelRecords ?? {})) {
    levelRecords[id] = Math.min(levelRecords[id] ?? Infinity, ms);
  }

  const speedTestRecords: Record<string, SpeedTestRecord> = { ...local.speedTestRecords };
  for (const [key, rec] of Object.entries(remote.speedTestRecords ?? {})) {
    if (rec && num(rec.wpm) > num(speedTestRecords[key]?.wpm)) speedTestRecords[key] = rec;
  }

  const topicElapsedMs = { ...local.topicElapsedMs };
  for (const [topic, ms] of Object.entries(remote.topicElapsedMs ?? {})) {
    const key = topic as keyof typeof topicElapsedMs;
    topicElapsedMs[key] = Math.max(topicElapsedMs[key] ?? 0, ms);
  }

  const stats = remote.typingStats;
  // На новом компьютере продолжаем с того места, где остановились
  const fresh = local.completedLevelIds.length === 0 && (remote.completedLevelIds?.length ?? 0) > 0;
  return {
    completedLevelIds: done,
    activityDates: [...new Set([...local.activityDates, ...(remote.activityDates ?? [])])].sort(),
    levelRecords,
    speedTestRecords,
    topicElapsedMs,
    gameStats: mergeGameStats(local.gameStats, sanitizeGameStats(remote.gameStats)),
    seenStickers: [...new Set([...local.seenStickers, ...(remote.seenStickers ?? [])])],
    secrets: [...new Set([...local.secrets, ...(remote.secrets ?? [])])],
    artbook: mergeArtbook(local.artbook, remote.artbook ?? {}),
    maxCombo: Math.max(local.maxCombo, num(remote.maxCombo)),
    typingStats: {
      totalChars: Math.max(local.typingStats.totalChars, num(stats?.totalChars)),
      totalErrors: Math.max(local.typingStats.totalErrors, num(stats?.totalErrors)),
      totalTimeMs: Math.max(local.typingStats.totalTimeMs, num(stats?.totalTimeMs)),
      bestCpm: Math.max(local.typingStats.bestCpm, num(stats?.bestCpm)),
    },
    ...(fresh && remote.activeTopic && remote.topicIndices
      ? { activeTopic: remote.activeTopic, topicIndices: remote.topicIndices }
      : {}),
  };
}
