import { describe, expect, it } from "vitest";
import { commonNouns, isKnownWord } from "@/features/word-chain";
import { BASE_WORDS, missedWords, usedTiles, wordProblem, wordsScore } from "./anagram";
import { finalSpreadMs } from "./classRoom";
import { CLASS_GAME_META, CLASS_GAMES, countLabel } from "./games";
import { HOTKEYS, isHotkey } from "./hotkeys";
import { seedFor, shuffledBy } from "./random";
import { readRound, writeRound } from "./roundSave";
import { catchSnow, startSnow } from "./snow";
import { guess, misses, nextRiddle, RIDDLES, riddleStatus, SNOWMAN_START } from "./snowman";
import { sameWord, typedPrefix, wrongLayout } from "./typed";
import { TYPOS } from "./typos";

describe("слова из слова", () => {
  const known = (w: string) => ["снег", "вес", "нос", "кот"].includes(w);

  it("берёт буквы только из слова и не больше, чем их там", () => {
    expect(usedTiles("снеговик", "снег")).toEqual([0, 1, 2, 3]);
    expect(usedTiles("снеговик", "кокос")).toBeNull();
    expect(wordProblem("снеговик", "снег", [], known)).toBeNull();
    expect(wordProblem("снеговик", "кот", [], known)).toContain("не хватает букв");
    expect(wordProblem("снеговик", "снег", ["снег"], known)).toContain("уже есть");
    expect(wordProblem("снеговик", "снеговик", [], () => true)).toContain("само слово");
    expect(wordProblem("снеговик", "ге", [], () => true)).toContain("трёх букв");
    expect(wordProblem("снеговик", "вко", [], known)).toContain("в словаре нет");
  });

  it("длинное слово дороже", () => expect(wordsScore(["вес", "снег", "венок"])).toBe(6));

  it("из каждого слова собирается хотя бы семь простых, и все их игра примет", () => {
    for (const base of BASE_WORDS) {
      const words = missedWords(base, [], commonNouns());
      expect(words.length, base).toBeGreaterThanOrEqual(7);
      for (const w of words) expect(wordProblem(base, w, [], (x) => isKnownWord(x, "nouns")), w).toBeNull();
    }
  });
});

describe("печать", () => {
  it("неверная буква в поле не попадает, ё и е одинаковы", () => {
    expect(typedPrefix("ёлка", "ел")).toBe("ел");
    expect(typedPrefix("ёлка", "елп")).toBe("ел");
    expect(sameWord(" Звездный", "звёздный")).toBe(true);
    expect([wrongLayout("cj"), wrongLayout("со")]).toEqual([true, false]);
  });

  it("в каждой паре правда есть ошибка, и повторов нет", () => {
    for (const [wrong, right] of TYPOS) expect(sameWord(wrong, right), right).toBe(false);
    expect(new Set(TYPOS.map(([, right]) => right)).size).toBe(TYPOS.length);
  });
});

describe("снеговик", () => {
  it("слово угадано, когда открыты все буквы, а повтор ничего не меняет", () => {
    let s = SNOWMAN_START;
    for (const l of "папк") s = guess(s, "папка", l);
    expect(s).toEqual({ index: 0, letters: ["п", "а", "к"], solved: 1 });
    expect(riddleStatus("папка", s.letters)).toBe("solved");
    expect(guess(s, "папка", "ж")).toBe(s);
    expect(nextRiddle(s)).toEqual({ index: 1, letters: [], solved: 1 });
  });

  it("шесть ошибок, и растаял", () => {
    let s = SNOWMAN_START;
    for (const l of "жзйцшщю") s = guess(s, "папка", l);
    expect(misses("папка", s.letters)).toBe(6);
    expect(riddleStatus("папка", s.letters)).toBe("melted");
    expect(s.solved).toBe(0);
  });

  it("буква е открывает ё, а загадки не повторяются", () => {
    expect(guess(SNOWMAN_START, "ё", "е").solved).toBe(1);
    expect(new Set(RIDDLES.map(([w]) => w)).size).toBe(RIDDLES.length);
    for (const [w, clue] of RIDDLES) {
      expect(w).toMatch(/^[а-яё]+$/);
      expect(clue.toLowerCase()).not.toContain(w);
    }
  });
});

describe("горячие клавиши", () => {
  const press = (code: string, more = {}) => ({ code, ctrlKey: true, metaKey: false, shiftKey: false, altKey: false, ...more });
  it("нужны Ctrl и та самая клавиша", () => {
    const copy = HOTKEYS.find((k) => k.id === "copy")!;
    expect(isHotkey(copy, press("KeyC"))).toBe(true);
    expect(isHotkey(copy, press("KeyV"))).toBe(false);
    expect(isHotkey(copy, press("KeyC", { ctrlKey: false }))).toBe(false);
    expect(isHotkey(copy, press("KeyC", { shiftKey: true }))).toBe(false);
  });
  it("нет сочетаний, которые закроют вкладку", () => {
    for (const k of HOTKEYS) expect(["KeyW", "KeyT", "KeyN", "KeyR"]).not.toContain(k.code);
  });
});

describe("снежинки", () => {
  it("на поле всегда одни и те же пять целей, и они не лежат друг на друге", () => {
    let a = 7;
    const rand = () => (a = (a * 16807) % 2147483647) / 2147483647;
    let list = startSnow(rand);
    const kinds = () => list.map((t) => t.kind).join();
    const first = kinds();
    for (let i = 0; i < 200; i += 1) {
      const id = list[i % 5].id;
      list = catchSnow(list, id, rand);
      expect(kinds()).toBe(first);
      expect(list.some((t) => t.id === id)).toBe(false);
      for (const t of list) {
        for (const u of list) if (t.id < u.id) expect(Math.hypot(t.x - u.x, t.y - u.y)).toBeGreaterThan(0.12);
      }
    }
  });
});

describe("раунд", () => {
  it("у соседей разный порядок, у одного игрока всегда тот же", () => {
    const list = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    expect(shuffledBy(list, seedFor(5, "a"))).toEqual(shuffledBy(list, seedFor(5, "a")));
    expect(shuffledBy(list, seedFor(5, "a"))).not.toEqual(shuffledBy(list, seedFor(5, "b")));
  });
  it("после F5 продолжается тот же раунд, а чужой не подставляется", () => {
    writeRound("1:сова", 4, { found: ["снег"] });
    expect(readRound("1:сова")).toEqual({ score: 4, data: { found: ["снег"] } });
    expect(readRound("2:сова")).toBeNull();
  });
  it("слова при числах", () => {
    const { unit } = CLASS_GAME_META.tree;
    expect([1, 3, 5, 11, 21, 112].map((n) => countLabel(n, unit))).toEqual([
      "1 игрушка", "3 игрушки", "5 игрушек", "11 игрушек", "21 игрушка", "112 игрушек",
    ]);
    expect(CLASS_GAMES.every((id) => CLASS_GAME_META[id].id === id)).toBe(true);
  });
});

it("итоги раунда не превышают предел Supabase даже у тридцати человек", () => {
  for (const n of [2, 10, 20, 30]) {
    const events = n * (n + 1);
    expect(events / (finalSpreadMs(n) / 1000), `игроков: ${n}`).toBeLessThan(90);
  }
  expect(finalSpreadMs(4)).toBeLessThan(1000);
});
