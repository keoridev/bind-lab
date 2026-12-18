import { describe, expect, it } from "vitest";
import { buildWarmup, openedRowsFromProgress } from "./weakSeries";
import { findKeyForChar } from "./typingData";

/** Детерминированный генератор для воспроизводимых тестов. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe("buildWarmup", () => {
  it("без слабых клавиш — общая разминка только по открытым рядам", () => {
    const w = buildWarmup({ layout: "RU", stats: {}, rows: 1, rng: seeded(1) });
    expect(w.kind).toBe("general");
    expect(w.focus).toEqual([]);
    expect(w.text.length).toBeGreaterThan(20);
    for (const ch of w.text.replace(/ /g, "")) {
      expect("фывапролджэ").toContain(ch);
    }
  });

  it("со слабыми клавишами — акцент на них, сначала слоги, потом слова", () => {
    const stats = { "RU:ы": { hits: 2, misses: 6 }, "RU:щ": { hits: 3, misses: 3 } };
    const w = buildWarmup({ layout: "RU", stats, rows: 3, rng: seeded(7) });
    expect(w.kind).toBe("weak");
    expect(w.focus).toEqual(["ы", "щ"]);
    expect(w.text).toContain("ы");
    expect(w.text.length).toBeLessThanOrEqual(80);
    expect(w.text.startsWith("ы")).toBe(true);
    expect(w.text).not.toMatch(/ {2}|^ | $/);
  });

  it("слабая заглавная, знак и Enter дают осмысленные серии", () => {
    const stats = {
      "EN:K": { hits: 1, misses: 5 },
      "EN:!": { hits: 1, misses: 4 },
      "EN:\n": { hits: 1, misses: 3 },
    };
    const w = buildWarmup({ layout: "EN", stats, rows: 3, rng: seeded(3) });
    expect(w.text).toContain("K");
    expect(w.text).toContain("!");
    expect(w.text).toContain("\n");
  });

  it("каждый символ серии есть на виртуальной клавиатуре нужной раскладки", () => {
    for (const layout of ["RU", "EN"] as const) {
      for (const rows of [1, 2, 3] as const) {
        const w = buildWarmup({ layout, stats: {}, rows, rng: seeded(rows) });
        for (const ch of w.text) {
          expect(findKeyForChar(ch, layout), `${layout} «${ch}»`).not.toBeNull();
        }
      }
    }
  });

  it("открытые ряды определяются по пройденным урокам", () => {
    expect(openedRowsFromProgress([])).toBe(1);
    expect(openedRowsFromProgress(["typ_touch_top"])).toBe(2);
    expect(openedRowsFromProgress(["typ_touch_top", "typ_exam_bottom"])).toBe(3);
  });
});
