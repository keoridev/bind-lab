import { describe, expect, it } from "vitest";
import { cleanPlayerName, dedupePlayerNames, isRealPlayerName } from "./playerName";

describe("isRealPlayerName", () => {
  it("не принимает пустые имена и заглушки «Игрок»", () => {
    expect(isRealPlayerName("")).toBe(false);
    expect(isRealPlayerName("  ")).toBe(false);
    expect(isRealPlayerName("Игрок")).toBe(false);
    expect(isRealPlayerName("игрок 2")).toBe(false);
    expect(isRealPlayerName("М")).toBe(false);
  });
  it("принимает обычные имена", () => {
    expect(isRealPlayerName("Маша")).toBe(true);
    expect(isRealPlayerName("  Артём К ")).toBe(true);
  });
});

describe("cleanPlayerName", () => {
  it("схлопывает пробелы и режет длину", () => {
    expect(cleanPlayerName("  Маша   К ")).toBe("Маша К");
    expect(cleanPlayerName("я".repeat(40))).toHaveLength(18);
  });
});

describe("dedupePlayerNames", () => {
  it("нумерует одинаковые имена стабильно, по id", () => {
    const a = dedupePlayerNames([
      { id: "b", name: "Маша" },
      { id: "a", name: "Маша" },
      { id: "c", name: "Петя" },
    ]);
    expect(a).toEqual({ a: "Маша", b: "Маша 2", c: "Петя" });
    const reversed = dedupePlayerNames([
      { id: "c", name: "Петя" },
      { id: "a", name: "Маша" },
      { id: "b", name: "Маша" },
    ]);
    expect(reversed).toEqual(a);
  });
  it("регистр не важен", () => {
    expect(dedupePlayerNames([{ id: "a", name: "маша" }, { id: "b", name: "Маша" }]).b).toBe("Маша 2");
  });
});
