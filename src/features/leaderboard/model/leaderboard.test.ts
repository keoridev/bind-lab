import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import {
  computeOwnScores,
  formatDuration,
  isValidLeaderboardName,
  normalizeLeaderboardName,
  rankEntries,
  type LeaderboardEntry,
} from "./leaderboard";

const entry = (p: Partial<LeaderboardEntry>): LeaderboardEntry => ({
  userId: "u",
  topic: "typing",
  name: "Игрок",
  levels: 1,
  timeMs: 1000,
  ...p,
});

describe("rankEntries", () => {
  it("сначала больше уровней, при равенстве — меньше времени", () => {
    const ranked = rankEntries([
      entry({ userId: "a", name: "Аня", levels: 3, timeMs: 9000 }),
      entry({ userId: "b", name: "Боря", levels: 5, timeMs: 99000 }),
      entry({ userId: "c", name: "Вика", levels: 3, timeMs: 4000 }),
    ]);
    expect(ranked.map((e) => e.userId)).toEqual(["b", "c", "a"]);
  });

  it("не показывает тех, кто ещё не прошёл ни одного уровня", () => {
    expect(rankEntries([entry({ levels: 0 })])).toEqual([]);
  });
});

describe("computeOwnScores", () => {
  it("считает уровни и время отдельно по вкладкам", () => {
    const typingIds = LEVELS_BY_TOPIC.typing.slice(0, 2).map((l) => l.id);
    const notepadId = LEVELS_BY_TOPIC.notepad[0].id;
    const scores = computeOwnScores([...typingIds, notepadId, "unknown"], {
      typing: 5000.4,
      mouse: 1200,
    });
    expect(scores.find((s) => s.topic === "typing")).toEqual({ topic: "typing", levels: 2, timeMs: 5000 });
    expect(scores.find((s) => s.topic === "notepad")).toEqual({ topic: "notepad", levels: 1, timeMs: 0 });
    expect(scores.find((s) => s.topic === "mouse")).toEqual({ topic: "mouse", levels: 0, timeMs: 1200 });
    expect(scores.find((s) => s.topic === "browser")).toBeUndefined();
  });
});

it("computeOwnScores: берёт лучшее время, а уровни без рекорда — по среднему", () => {
  const [a, b] = LEVELS_BY_TOPIC.typing.map((l) => l.id);
  const time = (records: Record<string, number>) =>
    computeOwnScores([a, b], { typing: 60_000 }, records).find((s) => s.topic === "typing")?.timeMs;
  expect(time({})).toBe(60_000);
  expect(time({ [a]: 5000 })).toBe(35_000);
  expect(time({ [a]: 5000, [b]: 7000 })).toBe(12_000);
});

describe("имя в рейтинге", () => {
  it("убирает лишние пробелы и обрезает длину", () => {
    expect(normalizeLeaderboardName("  Маша   К  ")).toBe("Маша К");
    expect(normalizeLeaderboardName("x".repeat(40))).toHaveLength(20);
    expect(isValidLeaderboardName("Я")).toBe(false);
    expect(isValidLeaderboardName("Ян")).toBe(true);
  });
});

describe("formatDuration", () => {
  it("коротко и по-русски", () => {
    expect(formatDuration(45_000)).toBe("45 сек");
    expect(formatDuration(12 * 60_000 + 5000)).toBe("12 мин 05 сек");
    expect(formatDuration(65 * 60_000)).toBe("1 ч 05 мин");
  });
});
