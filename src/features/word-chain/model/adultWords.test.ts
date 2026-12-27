import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { isAdultWord } from "./adultWords";
import { findClosestSuggestion, getDictionarySet, isKnownWord, loadExtendedRussianDictionary } from "./dictionary";

describe("взрослые слова в цепочке", () => {
  beforeAll(async () => {
    // Настоящий большой словарь, который игра скачивает с сайта
    const raw = readFileSync("public/dictionaries/ru-words.txt", "utf8");
    vi.stubGlobal("fetch", async () => new Response(raw));
    expect(await loadExtendedRussianDictionary()).toBeGreaterThan(130_000);
  });
  afterAll(() => vi.unstubAllGlobals());

  it.each(["гей", "секс", "сексуальный", "лесбиянка", "порнография", "проститутка", "жопа", "наркотик", "сука"])(
    "«%s» не принимается ни в каком наборе",
    (word) => {
      for (const set of ["all", "nouns", "names", "geo", "countries"] as const) expect(isKnownWord(word, set)).toBe(false);
    },
  );

  it("и подсказкой не выскакивает", () => {
    expect(findClosestSuggestion("сикс", "С", "all", new Set())).not.toBe("секс");
    expect([...getDictionarySet("all")].filter(isAdultWord)).toEqual([]);
  });

  it.each(["дурак", "болван", "балбес", "гейзер", "геймер", "мочалка", "простить", "сучок", "совокупность", "страховка", "член", "грудь", "героиня", "команда", "хулиган"])(
    "«%s» — обычное слово и остаётся",
    (word) => expect(isKnownWord(word, "all")).toBe(true),
  );
});
