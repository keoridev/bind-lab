import type { DuelPlayerState } from "./duelClient";

export type TeamId = 0 | 1;
export type TeamMap = Record<string, TeamId>;

export const TEAM_NAMES: readonly [string, string] = ["Снегири", "Синицы"];
export const TEAM_BG = ["bg-accent", "bg-[var(--team-b)]"] as const;

/** Делит поровну: кого ведущий поставил сам, остаётся, остальные идут туда, где меньше. */
export function assignTeams(ids: readonly string[], fixed: TeamMap = {}): TeamMap {
  const out: TeamMap = {};
  const size = [0, 0];
  for (const id of ids) {
    if (fixed[id] === undefined) continue;
    out[id] = fixed[id];
    size[fixed[id]] += 1;
  }
  for (const id of ids) {
    if (out[id] !== undefined) continue;
    const team: TeamId = size[1] < size[0] ? 1 : 0;
    out[id] = team;
    size[team] += 1;
  }
  return out;
}

export function shuffleTeams(ids: readonly string[], random = Math.random): TeamMap {
  const list = [...ids];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return assignTeams(list);
}

/**
 * Скорости команды складываются. Если в одной команде меньше людей,
 * её сумма увеличивается так, будто недостающие печатают как остальные.
 */
export function teamScores(players: readonly DuelPlayerState[], teams: TeamMap): [number, number] {
  const sum = [0, 0];
  const size = [0, 0];
  for (const p of players) {
    const team = teams[p.id];
    if (team === undefined) continue;
    sum[team] += p.wpm;
    size[team] += 1;
  }
  const full = Math.max(size[0], size[1]);
  const score = (t: TeamId) => (size[t] === 0 ? 0 : Math.round((sum[t] * full) / size[t]));
  return [score(0), score(1)];
}

/** Кто впереди; null — поровну. */
export function leadingTeam([a, b]: readonly [number, number]): TeamId | null {
  return a === b ? null : a > b ? 0 : 1;
}
