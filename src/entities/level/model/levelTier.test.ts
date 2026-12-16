import { describe, expect, it } from "vitest";
import { deriveDifficulty, isWithinDifficulty } from "./levelTier";

describe("deriveDifficulty", () => {
  it("делит модуль на три ступени", () => {
    const tiers = Array.from({ length: 9 }, (_, i) => deriveDifficulty(i + 1, 9));
    expect(tiers).toEqual([
      "beginner", "beginner", "beginner",
      "intermediate", "intermediate", "intermediate",
      "advanced", "advanced", "advanced",
    ]);
  });

  it("первый уровень всегда «Новичок», последний — «Профи»", () => {
    expect(deriveDifficulty(1, 34)).toBe("beginner");
    expect(deriveDifficulty(34, 34)).toBe("advanced");
    expect(deriveDifficulty(1, 1)).toBe("beginner");
  });
});

describe("isWithinDifficulty", () => {
  it("сравнивает ступени", () => {
    expect(isWithinDifficulty("beginner", "beginner")).toBe(true);
    expect(isWithinDifficulty("intermediate", "beginner")).toBe(false);
    expect(isWithinDifficulty("beginner", "advanced")).toBe(true);
  });
});
