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
  if (!old) return [{ ...next, results }, ...races].slice(0, RACE_HISTORY_MAX);
  if (JSON.stringify(old.results) === JSON.stringify(results)) return races;
  return races.map((r) => (r === old ? { ...old, results } : r));
}

export interface WinCount {
  name: string;
  wins: number;
  races: number;
}

/** Таблица побед: сначала у кого больше побед, при равенстве — кто победил за меньшее число гонок. */
export function countWins(races: readonly RaceRecord[]): WinCount[] {
  const table = new Map<string, WinCount>();
  for (const race of races) {
    race.results.forEach((r, i) => {
      const row = table.get(r.name) ?? { name: r.name, wins: 0, races: 0 };
      row.races += 1;
      if (i === 0 && r.finishedMs !== null) row.wins += 1;
      table.set(r.name, row);
    });
  }
  return [...table.values()].sort(
    (a, b) => b.wins - a.wins || a.races - b.races || a.name.localeCompare(b.name, "ru")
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
