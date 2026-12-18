import { beforeEach, describe, expect, it } from "vitest";
import { SNIPPETS } from "./snippets";
import { isBetter, loadBests, saveBest } from "./bests";
import { initialState, typeKey } from "@/features/code-typing";

beforeEach(() => localStorage.clear());

describe("рекорды «Код / Языки»", () => {
  it("читает старый формат и пропускает битые записи", () => {
    localStorage.setItem(
      "bindlab-codelab-bests-v1",
      JSON.stringify({ a: { cpm: 120, accuracy: 98 }, b: "junk" }),
    );
    expect(loadBests()).toEqual({ a: { cpm: 120, accuracy: 98 } });
    localStorage.setItem("bindlab-codelab-bests-v1", "{not json");
    expect(loadBests()).toEqual({});
  });

  it("сравнивает по скорости, потом точности, потом времени", () => {
    expect(isBetter(undefined, { cpm: null, accuracy: 90 })).toBe(true);
    expect(
      isBetter({ cpm: 100, accuracy: 100 }, { cpm: 90, accuracy: 100 }),
    ).toBe(false);
    expect(
      isBetter({ cpm: null, accuracy: 90 }, { cpm: null, accuracy: 95 }),
    ).toBe(true);
    expect(
      isBetter(
        { cpm: 80, accuracy: 95, timeMs: 9000 },
        { cpm: 80, accuracy: 95, timeMs: 8000 },
      ),
    ).toBe(true);
  });

  it("хуже — не перезаписывает", () => {
    const first = saveBest({}, "x", { cpm: 100, accuracy: 100 });
    expect(saveBest(first, "x", { cpm: 50, accuracy: 100 })).toBe(first);
  });
});

describe("пресеты", () => {
  it("уникальные id, только ASCII, проходятся без ошибок", () => {
    const ids: string[] = [];
    for (const list of Object.values(SNIPPETS)) {
      expect(list.length).toBeGreaterThanOrEqual(3);
      for (const sn of list) {
        ids.push(sn.id);
        expect(/^[\x20-\x7e\n]+$/.test(sn.code), sn.id).toBe(true);
        let s = initialState(sn.code);
        const input = sn.code.replace(/\n[ ]*/g, "\n").replace(/^ +/, "");
        let t = 0;
        for (const ch of input) s = typeKey(sn.code, s, ch, (t += 100));
        expect(s.finished, sn.id).toBe(true);
        expect(s.errors, sn.id).toBe(0);
      }
    }
    expect(new Set(ids).size).toBe(ids.length);
  });
});
