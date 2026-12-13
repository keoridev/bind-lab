import { describe, expect, it } from "vitest";
import { isUnlockKey } from "./lock";

describe("экран блокировки", () => {
  it("не снимается автоповтором удержанной клавиши", () => {
    expect(isUnlockKey({ key: "l", repeat: true })).toBe(false);
  });
  it("не снимается одним модификатором", () => {
    for (const key of ["Alt", "Shift", "Control", "Meta"]) {
      expect(isUnlockKey({ key, repeat: false })).toBe(false);
    }
  });
  it("снимается обычной клавишей", () => {
    expect(isUnlockKey({ key: "Enter", repeat: false })).toBe(true);
  });
});
