import { describe, expect, it } from "vitest";
import { countWins, RACE_HISTORY_MAX, type RaceRecord, type RaceResult, upsertRace } from "./raceHistory";

const res = (name: string, finishedMs: number | null): RaceResult => ({
  id: name, name, finishedMs, wpm: 20, accuracy: 95, me: false,
});
const race = (id: number, ...results: RaceResult[]): RaceRecord => ({
  id, at: id, room: "1234", packId: "words", wordCount: 10, results,
});

describe("upsertRace", () => {
  it("дополняет гонку, а не дублирует её, и ставит всех по местам", () => {
    const first = upsertRace([], race(1, res("Аня", null), res("Тимур", 9000)));
    const second = upsertRace(first, race(1, res("Аня", 8000), res("Тимур", 9000)));
    expect(second).toHaveLength(1);
    expect(second[0].results.map((r) => r.name)).toEqual(["Аня", "Тимур"]);
  });
  it("помнит тех, кто вышел из комнаты после финиша", () => {
    const first = upsertRace([], race(1, res("Тимур", 9000), res("Аня", null)));
    const second = upsertRace(first, race(1, res("Аня", 12000)));
    expect(second[0].results.map((r) => r.name)).toEqual(["Тимур", "Аня"]);
  });
  it("без изменений возвращает тот же список", () => {
    const list = upsertRace([], race(1, res("Аня", 5000)));
    expect(upsertRace(list, race(1, res("Аня", 5000)))).toBe(list);
  });
  it("хранит ограниченное число гонок, новые сверху", () => {
    let list: RaceRecord[] = [];
    for (let i = 1; i <= RACE_HISTORY_MAX + 5; i++) list = upsertRace(list, race(i, res("Аня", 5000)));
    expect(list).toHaveLength(RACE_HISTORY_MAX);
    expect(list[0].id).toBe(RACE_HISTORY_MAX + 5);
  });
});

it("countWins: победа только у того, кто дошёл до финиша первым", () => {
  const table = countWins([
    race(1, res("Тимур", 9000), res("Аня", 9500)),
    race(2, res("Тимур", 9000), res("Аня", null)),
    race(3, res("Аня", 8000), res("Тимур", 9000)),
    race(4, res("Аня", null)),
  ]);
  expect(table).toEqual([
    { name: "Тимур", wins: 2, races: 3 },
    { name: "Аня", wins: 1, races: 4 },
  ]);
});
