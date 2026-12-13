import { describe, expect, it } from "vitest";
import { isTokenPressed } from "./useKeyboardEngine";

const none = { ctrl: false, shift: false, alt: false, meta: false };

describe("isTokenPressed", () => {
  it("распознаёт левый и правый модификатор", () => {
    expect(isTokenPressed("ctrl", new Set(["ControlLeft"]))).toBe(true);
    expect(isTokenPressed("ctrl", new Set(["ControlRight"]))).toBe(true);
    expect(isTokenPressed("shift", new Set(["ShiftRight"]))).toBe(true);
    expect(isTokenPressed("alt", new Set(["AltLeft"]))).toBe(true);
    expect(isTokenPressed("meta", new Set(["MetaLeft"]))).toBe(true);
  });

  it("учитывает виртуальные (экранные) модификаторы", () => {
    expect(isTokenPressed("ctrl", new Set(), { ...none, ctrl: true })).toBe(true);
    expect(isTokenPressed("meta", new Set(), { ...none, meta: true })).toBe(true);
    expect(isTokenPressed("ctrl", new Set(), none)).toBe(false);
  });

  it("обычные клавиши сравниваются по event.code", () => {
    expect(isTokenPressed("KeyC", new Set(["KeyC"]))).toBe(true);
    expect(isTokenPressed("KeyC", new Set(["KeyV"]))).toBe(false);
  });
});
