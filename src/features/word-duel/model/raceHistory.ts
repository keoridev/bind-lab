import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DuelPlayerState } from "./duelClient";
import type { WordPackId } from "./wordPacks";

export const RACE_HISTORY_KEY = "bindlab-race-history";
/** Сколько последних гонок помним. */
export const RACE_HISTORY_MAX = 100;

export interface RaceResult {
  id: string;
  name: string;
  /** null — не закончил гонку. */
  finishedMs: number | null;
  wpm: number;
  accuracy: number;
  me: boolean;
}

export interface RaceRecord {
  /** Номер гонки (seed): по нему результаты дополняются, а не дублируются. */
  id: number;
  at: number;
  room: string;
  packId: WordPackId;
  wordCount: number;
  results: RaceResult[];
}

function byPlace(a: RaceResult, b: RaceResult): number {
  return (a.finishedMs ?? Infinity) === (b.finishedMs ?? Infinity)
    ? 0
    : (a.finishedMs ?? Infinity) - (b.finishedMs ?? Infinity);
}

export function toResults(
  players: readonly DuelPlayerState[],
  nameOf: (p: DuelPlayerState) => string,
  meId: string
): RaceResult[] {
  return players.map((p) => ({
    id: p.id,
    name: nameOf(p),
    finishedMs: p.finishedMs,
    // Скорость незакончившего всё время меняется — в историю она не нужна
    wpm: p.finishedMs === null ? 0 : p.wpm,
    accuracy: p.finishedMs === null ? 0 : p.accuracy,
    me: p.id === meId,
  }));
}

/**
 * Добавляет гонку или дополняет уже записанную.
 * Кто вышел из комнаты после финиша, остаётся в результатах.
 * Если ничего не изменилось, возвращает тот же массив.
 */
export function upsertRace(races: RaceRecord[], next: RaceRecord): RaceRecord[] {
  const old = races.find((r) => r.id === next.id);
  const fresh = new Set(next.results.map((r) => r.id));
  const results = [
    ...next.results.map((r) => {
      const was = old?.results.find((o) => o.id === r.id);
      return was && was.finishedMs !== null && r.finishedMs === null ? was : r;
    }),
    ...(old?.results.filter((r) => !fresh.has(r.id)) ?? []),
  ].sort(byPlace);
  if (!old) {
    return [{ ...next, results }, ...races]
      .sort((a, b) => b.at - a.at)
      .slice(0, RACE_HISTORY_MAX);
  }
  if (JSON.stringify(old.results) === JSON.stringify(results)) return races;
  return races.map((r) => (r === old ? { ...old, results } : r));
}

/** Очки за 1-е, 2-е и 3-е место: на пьедестал попадают не только победители. */
export const PLACE_POINTS = [3, 2, 1] as const;

export interface Standing {
  name: string;
  points: number;
  wins: number;
}

/**
 * Общий счёт: у кого больше очков, при равенстве — у кого больше побед.
 * Гонка в одиночку очков не даёт.
 */
export function rankStandings(races: readonly RaceRecord[]): Standing[] {
  const table = new Map<string, Standing>();
  for (const race of races) {
    if (race.results.length < 2) continue;
    race.results.forEach((r, i) => {
      if (r.finishedMs === null) return;
      const row = table.get(r.name) ?? { name: r.name, points: 0, wins: 0 };
      row.points += PLACE_POINTS[i] ?? 0;
      if (i === 0) row.wins += 1;
      table.set(r.name, row);
    });
  }
  return [...table.values()].sort(
    (a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name, "ru")
  );
}

/** «1 очко», «2 очка», «5 очков». */
export function pointsLabel(n: number): string {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} очко`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} очка`;
  return `${n} очков`;
}

const WEEK_MS = 7 * 86_400_000;

/** Гонки для общего счёта: в комнате — сегодняшние гонки этой комнаты, иначе — за неделю. */
export function racesForStandings(
  races: readonly RaceRecord[],
  now: number,
  room?: string
): RaceRecord[] {
  return races.filter((r) =>
    room ? r.room === room && isSameDay(r.at, now) : now - r.at < WEEK_MS
  );
}

export function isSameDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

interface RaceHistoryStore {
  races: RaceRecord[];
  save: (race: RaceRecord) => void;
  clear: () => void;
}

/** История гонок хранится в этом браузере: сервер результаты не запоминает. */
export const useRaceHistory = create<RaceHistoryStore>()(
  persist(
    (set, get) => ({
      races: [],
      save: (race) => {
        const races = upsertRace(get().races, race);
        if (races !== get().races) set({ races });
      },
      clear: () => set({ races: [] }),
    }),
    {
      name: RACE_HISTORY_KEY,
      version: 1,
      partialize: (s) => ({ races: s.races }),
      merge: (saved, current) => {
        const races = (saved as { races?: unknown } | undefined)?.races;
        return {
          ...current,
          races: Array.isArray(races)
            ? (races as RaceRecord[]).filter((r) => r && Array.isArray(r.results))
            : [],
        };
      },
    }
  )
);
