import { describe, expect, it } from "vitest";
import type { DuelPlayerState } from "./duelClient";
import { progressIntervalMs, shortNameList, stillRacing } from "./raceRoom";

const player = (id: string, finishedMs: number | null, isBot = false): DuelPlayerState => ({
  id, name: id, isBot, finishedMs, progress: 0, wordIndex: 0, wpm: 0, accuracy: 100,
});

describe("progressIntervalMs", () => {
  it.each([2, 6, 15, 30, 35])("комната на %i человек укладывается в лимит", (n) => {
    const perSecond = (n * (n + 1) * 1000) / progressIntervalMs(n);
    expect(perSecond).toBeLessThanOrEqual(61);
  });
  it("в маленькой комнате полоски живые", () => {
    expect(progressIntervalMs(6)).toBeLessThanOrEqual(700);
  });
});

describe("stillRacing", () => {
  const players = { a: player("a", 1000), b: player("b", null), late: player("late", null), bot: player("bot", null, true) };
  it("не ждёт зашедших посреди гонки, вышедших и бота", () => {
    expect(stillRacing(players, ["a", "b", "gone", "bot"]).map((p) => p.id)).toEqual(["b"]);
  });
});

it("shortNameList сокращает длинный список", () => {
  expect(shortNameList(["Аня", "Олег"])).toBe("Аня, Олег");
  expect(shortNameList(["1", "2", "3", "4", "5", "6"])).toBe("1, 2, 3, 4 и ещё 2");
});
