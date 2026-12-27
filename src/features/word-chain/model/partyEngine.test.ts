import { describe, expect, it } from "vitest";
import {
  activeParty,
  alivePlayers,
  answerParty,
  dropGone,
  missParty,
  partyPlaces,
  partyWordProblem,
  returnParty,
  startParty,
  turnLimitMs,
  upcoming,
} from "./partyEngine";

const game = (names: string[], lives = 1, letter = "К") =>
  startParty({
    players: names.map((n) => ({ id: n, name: n })),
    letter,
    category: "all",
    turnMs: 15_000,
    lives,
    gameId: 1,
    nowMs: 0,
  });

describe("цепочка всем классом", () => {
  it("ход идёт по кругу, а буква берётся из прошлого слова", () => {
    let s = game(["Сова", "Лиса", "Ёжик"]);
    s = answerParty(s, "Сова", "кот", 1000);
    expect([activeParty(s)?.id, s.letter]).toEqual(["Лиса", "Т"]);
    s = answerParty(s, "Лиса", "Тигр", 2000);
    s = answerParty(s, "Ёжик", "рыба", 3000);
    expect([activeParty(s)?.id, s.letter, s.round]).toEqual(["Сова", "А", 1]);
    expect(s.words.map((w) => w.word)).toEqual(["кот", "тигр", "рыба"]);
  });

  it("чужой ход, не та буква и повтор ничего не меняют", () => {
    const s = game(["Сова", "Лиса"]);
    expect(answerParty(s, "Лиса", "кот", 1)).toBe(s);
    expect(answerParty(s, "Сова", "тигр", 1)).toBe(s);
    const next = { ...answerParty(s, "Сова", "кок", 1) };
    expect(next.letter).toBe("К");
    expect(answerParty(next, "Лиса", "кок", 2)).toBe(next);
  });

  it("кто не успел, вылетает, и круг его пропускает", () => {
    let s = missParty(game(["Сова", "Лиса", "Ёжик"]), 15_000);
    expect(alivePlayers(s).map((p) => p.id)).toEqual(["Лиса", "Ёжик"]);
    s = answerParty(s, "Лиса", "кот", 16_000);
    s = answerParty(s, "Ёжик", "тигр", 17_000);
    expect(activeParty(s)?.id).toBe("Лиса");
    s = missParty(s, 40_000);
    expect(s.phase).toBe("finished");
    expect(partyPlaces(s).map((p) => p.id)).toEqual(["Ёжик", "Лиса", "Сова"]);
  });

  it("с двумя жизнями первый промах прощается, а ушедший выбывает сразу", () => {
    let s = missParty(game(["Сова", "Лиса", "Ёжик"], 2), 1);
    expect(s.players[0]).toMatchObject({ lives: 1, outOrder: null });
    expect(s.last?.kind).toBe("miss");
    s = missParty(s, 2, true);
    expect(s.players[1].outOrder).toBe(1);
  });

  it("ушедший не может победить", () => {
    const s = game(["Сова", "Лиса", "Ёжик"]);
    const two = dropGone(s, new Set(["Сова"]), 1);
    expect([two.phase, activeParty(two)?.id]).toEqual(["playing", "Лиса"]);
    const one = dropGone(s, new Set(["Лиса", "Ёжик"]), 1);
    expect([one.phase, partyPlaces(one)[0].id]).toEqual(["finished", "Сова"]);
    expect(dropGone(s, new Set(), 1)).toBe(s);
    expect(alivePlayers(dropGone(s, new Set(["Сова", "Лиса", "Ёжик"]), 1))).toHaveLength(1);
  });

  it("вернувшийся снова в игре с теми же жизнями, а вылетевший — нет", () => {
    let s = missParty(game(["Сова", "Лиса", "Ёжик", "Бобр"], 1), 1);
    s = dropGone(s, new Set(["Ёжик"]), 2);
    s = returnParty(s, new Set(["Сова", "Ёжик"]));
    expect(alivePlayers(s).map((p) => p.id)).toEqual(["Лиса", "Ёжик", "Бобр"]);
    expect(s.players[2].lives).toBe(1);
    expect(s.players[0].outOrder).toBe(1);
  });

  it("тридцать игроков доигрывают до одного победителя", () => {
    let s = game(Array.from({ length: 30 }, (_, i) => `Игрок${i}`), 2);
    let turns = 0;
    while (s.phase === "playing" && turns < 500) {
      s = missParty(s, (turns += 1));
    }
    // 29 вылетели по два промаха, победитель промахнулся один раз
    expect(turns).toBe(59);
    expect(alivePlayers(s)).toHaveLength(1);
    expect(new Set(s.players.map((p) => p.outOrder)).size).toBe(30);
  });

  it("с каждым кругом времени меньше, но не меньше шести секунд", () => {
    const s = game(["Сова", "Лиса"]);
    expect([0, 1, 5, 50].map((round) => turnLimitMs({ ...s, round }))).toEqual([15_000, 14_000, 10_000, 6_000]);
  });

  it("объясняет, что не так со словом", () => {
    const s = game(["Сова", "Лиса"]);
    expect(partyWordProblem(s, "кот")).toBeNull();
    expect(partyWordProblem(s, "тигр")).toContain("«К»");
    expect(partyWordProblem(s, "rjn")).toContain("русский язык");
    expect(partyWordProblem(s, "кщщщ")).toContain("словаре");
    expect(upcoming(s, 5).map((p) => p.id)).toEqual(["Лиса"]);
  });
});
