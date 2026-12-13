import { describe, expect, it } from "vitest";
import { detectLayoutFromChar, getCanonicalKey } from "./layoutDetector";

describe("detectLayoutFromChar", () => {
  it("определяет раскладку по символу", () => {
    expect(detectLayoutFromChar("ж")).toBe("RU");
    expect(detectLayoutFromChar("q")).toBe("EN");
    expect(detectLayoutFromChar("1", "EN")).toBe("EN");
  });
});

describe("getCanonicalKey", () => {
  it("не зависит от раскладки благодаря event.code", () => {
    const event = new KeyboardEvent("keydown", { code: "KeyC", key: "с" });
    expect(getCanonicalKey(event)).toBe("C");
  });
});
