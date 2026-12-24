import { describe, expect, it } from "vitest";
import type { DuelPlayerState } from "./duelClient";
import { pickLeader, progressIntervalMs, shortNameList, stillRacing } from "./raceRoom";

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

describe("pickLeader", () => {
  it("создатель важнее всех, без него — кто вошёл раньше, при равенстве — по id", () => {
    const a = { id: "a", joinedAt: 5 };
    const b = { id: "b", joinedAt: 3 };
    const c = { id: "c", joinedAt: 9, host: true };
    expect(pickLeader([a, b, c])?.id).toBe("c");
    expect(pickLeader([a, b])?.id).toBe("b");
    expect(pickLeader([{ id: "z", joinedAt: 1 }, { id: "y", joinedAt: 1 }])?.id).toBe("y");
    expect(pickLeader([])).toBeNull();
    // Создатель вернулся после обрыва, а старое подключение сервер ещё не убрал
    expect(pickLeader([{ id: "old", joinedAt: 1, host: true }, { id: "new", joinedAt: 8, host: true }])?.id).toBe("new");
  });
});
