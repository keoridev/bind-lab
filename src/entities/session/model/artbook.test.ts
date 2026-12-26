import { describe, expect, it } from "vitest";
import { type ArtPage, artCounts, MAX_PLACED, mergeArtbook, sanitizeArtbook } from "./artbook";

const page = (patch: Partial<ArtPage> = {}): ArtPage => ({ fills: { 0: 1 }, stickers: [], done: false, at: 10, ...patch });

describe("раскраски", () => {
  it("мусор из памяти отбрасывается", () => {
    expect(sanitizeArtbook(null)).toEqual({});
    expect(sanitizeArtbook({ "../evil": page(), frog: "нет" })).toEqual({});
    const { frog } = sanitizeArtbook({
      frog: {
        fills: { 1: 5, 2: "красный", "-1": 3, 9999: 1 },
        stickers: [{ id: "owl", x: 999, y: -5, s: 50, r: 10 }, { id: "a/b" }, null],
        at: "вчера",
      },
    });
    expect(frog).toEqual({ fills: { 1: 5 }, stickers: [{ id: "owl", x: 120, y: 0, s: 3, r: 10 }], done: false, at: 0 });
  });

  it("с двух компьютеров остаётся свежий рисунок, а законченный таким и остаётся", () => {
    const old = { frog: page({ done: true }), sea: page() };
    const fresh = { frog: page({ fills: { 0: 7 }, at: 20 }), space: page() };
    for (const merged of [mergeArtbook(old, fresh), mergeArtbook(fresh, old)]) {
      expect(Object.keys(merged).sort()).toEqual(["frog", "sea", "space"]);
      expect(merged.frog).toMatchObject({ fills: { 0: 7 }, done: true, at: 20 });
    }
  });

  it("считает начатые, готовые, краски и приклеенное", () => {
    const sticker = { id: "owl", x: 1, y: 1, s: 1, r: 0 };
    expect(artCounts({})).toEqual({ started: 0, done: 0, colors: 0, placed: 0 });
    expect(
      artCounts({ a: page({ fills: { 0: 1, 1: 1, 2: 4 }, done: true }), b: page({ fills: {}, stickers: [sticker, sticker] }) }),
    ).toEqual({ started: 1, done: 1, colors: 2, placed: 2 });
  });

  it("полностью заполненная книга помещается в сохранение ученика", () => {
    // База не принимает прогресс длиннее 100 000 символов
    const fills = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [i, 103]));
    const stickers = Array.from({ length: MAX_PLACED }, () => ({ id: "chain_words_300", x: 100.55, y: 80.55, s: 2.55, r: 345 }));
    const book = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`page_name_${i}`, page({ fills, stickers })]));
    expect(JSON.stringify(book).length).toBeLessThan(40_000);
  });
});
