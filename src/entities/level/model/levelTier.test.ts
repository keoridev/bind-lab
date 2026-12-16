import { describe, expect, it } from "vitest";
import { getLevelTier } from "./levelTier";

describe("getLevelTier", () => {
  it("делит модуль на три ступени", () => {
    const tiers = Array.from({ length: 9 }, (_, i) => getLevelTier(i + 1, 9));
    expect(tiers).toEqual([
      "beginner", "beginner", "beginner",
      "confident", "confident", "confident",
      "pro", "pro", "pro",
    ]);
  });

  it("первый уровень всегда «Новичок», последний — «Профи»", () => {
    expect(getLevelTier(1, 34)).toBe("beginner");
    expect(getLevelTier(34, 34)).toBe("pro");
    expect(getLevelTier(1, 1)).toBe("beginner");
  });
});
