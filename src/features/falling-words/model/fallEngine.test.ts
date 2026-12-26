import { describe, expect, it } from "vitest";
import { WORD_PACKS } from "@/features/word-duel";
import {
  comboFactor,
  type Drop,
  type FallState,
  fallWords,
  releaseFall,
  startFall,
  tickFall,
  typeFall,
} from "./fallEngine";

const drop = (id: number, word: string, patch: Partial<Drop> = {}): Drop => ({ id, word, kind: "word", lane: id, y: 0.1, ...patch });
const with_ = (...drops: Drop[]): FallState => ({ ...startFall("words", "calm"), drops, spawned: drops.length, sinceSpawn: 0 });
const type = (s: FallState, text: string) => [...text].reduce((st, ch) => typeFall(st, ch).state, s);

describe("падающие слова", () => {
  it("слово ловится, когда набрано целиком, и растит серию", () => {
    const s = type(with_(drop(1, "окно"), drop(2, "лес")), "окно");
    expect(s.drops.map((d) => d.word)).toEqual(["лес"]);
    expect(s).toMatchObject({ caught: 1, combo: 1, score: 20, targetId: null, hits: 4, misses: 0 });
  });

  it("ошибка сбивает серию, но слово остаётся выбранным", () => {
    const s = type({ ...with_(drop(1, "окно")), combo: 7 }, "окл");
    expect(s).toMatchObject({ combo: 0, misses: 1, typed: 2, targetId: 1 });
    expect(s.keys["н"]).toEqual({ hits: 0, misses: 1 });
    expect(type(s, "но").caught).toBe(1);
  });

  it("Backspace отпускает слово, и можно взять другое", () => {
    const s = type(releaseFall(type(with_(drop(1, "окно"), drop(2, "лес")), "ок")), "лес");
    expect(s.drops.map((d) => d.word)).toEqual(["окно"]);
  });

  it("три слова на земле — конец игры", () => {
    const s = { ...with_(drop(1, "окно", { y: 0.999 }), drop(2, "лес", { y: 0.999 })), lives: 3 };
    const one = tickFall(s, 1).state;
    expect(one).toMatchObject({ lives: 1, phase: "playing", lost: ["окно", "лес"] });
    const end = tickFall({ ...one, drops: [drop(9, "дом", { y: 1 })] }, 0.1).state;
    expect(end).toMatchObject({ lives: 0, phase: "finished" });
  });

  it("звезда ловит всё, снежинка замедляет", () => {
    expect(type(with_(drop(1, "лес", { kind: "star" }), drop(2, "окно"), drop(3, "мост")), "лес")).toMatchObject({ caught: 3, drops: [] });
    const cold = type(with_(drop(1, "лес", { kind: "freeze" }), drop(2, "окно")), "лес");
    expect(cold.freezeLeft).toBeGreaterThan(0);
    const y = cold.drops[0].y;
    const moved = tickFall(cold, 0.1).state.drops[0].y - y;
    const usual = tickFall({ ...cold, freezeLeft: 0 }, 0.1).state.drops[0].y - y;
    expect(moved).toBeCloseTo(usual / 4);
  });

  it.each(["letters", ...WORD_PACKS.map((p) => p.id)] as const)("в наборе %s первые буквы на экране всегда разные", (pack) => {
    let s: FallState = { ...startFall(pack, "storm"), lives: 1000 };
    let most = 0;
    for (let i = 0; i < 1500; i += 1) {
      s = tickFall(s, 0.1).state;
      const firsts = s.drops.map((d) => d.word[0].toLowerCase());
      expect(new Set(firsts).size).toBe(firsts.length);
      most = Math.max(most, firsts.length);
    }
    expect(most).toBeGreaterThan(2);
    expect(fallWords(pack).every((w) => !/\s/.test(w))).toBe(true);
  });

  it("множитель растёт каждые пять слов и останавливается на пяти", () => {
    expect([0, 4, 5, 10, 100].map(comboFactor)).toEqual([1, 1, 2, 3, 5]);
  });
});
