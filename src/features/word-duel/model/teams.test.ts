import { describe, expect, it } from "vitest";
import type { DuelPlayerState } from "./duelClient";
import { assignTeams, leadingTeam, shuffleTeams, teamScores } from "./teams";

const player = (id: string, wpm: number) => ({ id, wpm }) as DuelPlayerState;
const sizes = (t: Record<string, number>) => [0, 1].map((n) => Object.values(t).filter((x) => x === n).length);

describe("гонка команд", () => {
  it("делит поровну и помнит, кого переставил ведущий", () => {
    const ids = Array.from({ length: 29 }, (_, i) => `p${i}`);
    expect(sizes(assignTeams(ids))).toEqual([15, 14]);
    expect(sizes(shuffleTeams(ids))).toEqual([15, 14]);
    const t = assignTeams(["a", "b", "c"], { a: 1, ушёл: 0 });
    expect(t).toEqual({ a: 1, b: 0, c: 0 });
  });

  it("складывает скорость команды", () => {
    const teams = assignTeams(["a", "b", "c", "d"], { a: 0, b: 0, c: 1, d: 1 });
    const scores = teamScores([player("a", 20), player("b", 30), player("c", 40), player("d", 5)], teams);
    expect(scores).toEqual([50, 45]);
    expect(leadingTeam(scores)).toBe(0);
  });

  it("меньшая команда не проигрывает из-за числа людей", () => {
    const teams = assignTeams(["a", "b", "c"], { a: 0, b: 0, c: 1 });
    expect(teamScores([player("a", 20), player("b", 20), player("c", 20)], teams)).toEqual([40, 40]);
    expect(leadingTeam([40, 40])).toBeNull();
    expect(teamScores([player("a", 20)], { a: 0 })).toEqual([20, 0]);
  });
});
