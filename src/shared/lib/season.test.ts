import { describe, expect, it } from "vitest";
import { isNewYearSeason } from "./season";

describe("isNewYearSeason", () => {
  it("с 1 декабря по 14 января", () => {
    expect(isNewYearSeason(new Date(2026, 10, 30))).toBe(false);
    expect(isNewYearSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isNewYearSeason(new Date(2027, 0, 14))).toBe(true);
    expect(isNewYearSeason(new Date(2027, 0, 15))).toBe(false);
  });
});
