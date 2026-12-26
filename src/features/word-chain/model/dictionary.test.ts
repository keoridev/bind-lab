import { describe, expect, it } from "vitest";
import { startChainMatch, submitChainWord } from "./chainEngine";
import { clampTime, formatTimeChoice } from "./chainTime";
import { CITIES, COUNTRIES } from "./countries";
import { type ChainCategory, getNextChainLetters, isKnownWord } from "./dictionary";

const next = (word: string, category: ChainCategory) => getNextChainLetters(word, category).letters[0];

describe("следующая буква", () => {
  it.each([
    ["Англия", "И"],
    ["Япония", "И"],
    ["Россия", "И"],
    ["Южная Корея", "Е"],
    ["Уругвай", "А"],
    ["Ямайка", "А"],
    ["Коста-Рика", "А"],
  ])("в странах %s → %s", (word, letter) => {
    expect(next(word, "countries")).toBe(letter);
    expect(next(word, "geo")).toBe(letter);
  });

  it("в обычных словах «Я» остаётся", () => {
    expect(next("семья", "nouns")).toBe("Я");
    expect(next("семья", "all")).toBe("Я");
  });

  it("если слов на букву не осталось, берётся предыдущая буква слова", () => {
    let state = startChainMatch({
      players: [
        { id: "a", name: "Сова" },
        { id: "b", name: "Лиса" },
      ],
      startingLetter: "Я",
      startingPlayerIndex: 0,
      category: "countries",
      initialTimeMs: 60_000,
      nowMs: 0,
    });
    state = { ...state, usedWords: COUNTRIES.filter((w) => w.startsWith("и")) };
    state = submitChainWord(state, "Япония", 1_000);
    expect(state.currentLetter).toBe("Н");
  });
});

describe("страны и города", () => {
  it("понимает пробел, дефис и заглавные буквы", () => {
    for (const word of ["Коста-Рика", "коста рика", " Шри-Ланка ", "ЮАР"]) {
      expect(isKnownWord(word, "countries")).toBe(true);
    }
    expect(isKnownWord("Москва", "countries")).toBe(false);
    expect(isKnownWord("Нью-Йорк", "geo")).toBe(true);
  });

  it("в списках только русские буквы и нет повторов", () => {
    for (const list of [COUNTRIES, CITIES]) {
      expect(list.filter((w) => !/^[а-я]+( [а-я]+)*$/.test(w))).toEqual([]);
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

describe("своё время", () => {
  it("держится в границах и подписано словами", () => {
    expect([5, 100, 9999, NaN].map(clampTime)).toEqual([30, 105, 600, 90]);
    expect([45, 90, 120].map(formatTimeChoice)).toEqual(["45 сек", "1 мин 30 сек", "2 мин"]);
  });
});
