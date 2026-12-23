import { describe, expect, it } from "vitest";
import { pointsLabel, RACE_HISTORY_MAX, racesForStandings, rankStandings, type RaceRecord, type RaceResult, upsertRace } from "./raceHistory";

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

describe("общий счёт", () => {
  it("даёт 3, 2 и 1 очко, а незакончившим и одиночкам — ничего", () => {
    expect(
      rankStandings([
        race(1, res("Тимур", 9000), res("Аня", 9500), res("Олег", 9900), res("Вера", 9950)),
        race(2, res("Аня", 9000), res("Тимур", null)),
        race(3, res("Вера", 5000)),
      ])
    ).toEqual([
      { name: "Аня", points: 5, wins: 1 },
      { name: "Тимур", points: 3, wins: 1 },
      { name: "Олег", points: 1, wins: 0 },
      { name: "Вера", points: 0, wins: 0 },
    ]);
  });
  it("в комнате считает только её сегодняшние гонки, иначе — неделю", () => {
    const now = new Date(2026, 11, 23, 12).getTime();
    const day = 86_400_000;
    const list = [
      { ...race(1), at: now - 1000 },
      { ...race(2), at: now - 1000, room: "9999" },
      { ...race(3), at: now - 3 * day },
      { ...race(4), at: now - 8 * day },
    ];
    expect(racesForStandings(list, now, "1234").map((r) => r.id)).toEqual([1]);
    expect(racesForStandings(list, now).map((r) => r.id)).toEqual([1, 2, 3]);
  });
  it("склоняет очки", () => {
    expect([1, 2, 5, 11, 12, 21, 24].map(pointsLabel)).toEqual([
      "1 очко", "2 очка", "5 очков", "11 очков", "12 очков", "21 очко", "24 очка",
    ]);
  });
});
