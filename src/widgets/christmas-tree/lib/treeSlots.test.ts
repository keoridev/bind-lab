import { describe, expect, it } from "vitest";
import { TOTAL_ALL_LEVELS } from "@/entities/level";
import { halfWidthAt, TREE_CENTER, treeSlots } from "@/shared/lib/treeSlots";

describe("treeSlots", () => {
  it.each([1, 10, TOTAL_ALL_LEVELS, 120])("%i игрушек: у каждой своё место на ветках", (n) => {
    const slots = treeSlots(n);
    expect(new Set(slots.map((s) => `${s.x}:${s.y}`)).size).toBe(n);
    for (const s of slots) {
      expect(Math.abs(s.x - TREE_CENTER)).toBeLessThan(halfWidthAt(s.y));
    }
  });

  it("игрушки всего курса не налезают друг на друга", () => {
    const slots = treeSlots(TOTAL_ALL_LEVELS);
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        expect(
          Math.hypot(slots[i].x - slots[j].x, slots[i].y - slots[j].y)
        ).toBeGreaterThan(18);
      }
    }
  });

  it("первые игрушки расходятся по всей ёлке", () => {
    const first = treeSlots(TOTAL_ALL_LEVELS).slice(0, 10);
    for (let i = 0; i < first.length; i++) {
      for (let j = i + 1; j < first.length; j++) {
        expect(
          Math.hypot(first[i].x - first[j].x, first[i].y - first[j].y)
        ).toBeGreaterThan(60);
      }
    }
  });

  it("пустой курс — пустая ёлка", () => expect(treeSlots(0)).toEqual([]));
});
