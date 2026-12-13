import { describe, expect, it } from "vitest";
import { getActiveFingers } from "./fingers";
import { findKeyForChar } from "./typingData";

const fingersFor = (char: string, layout: "RU" | "EN" = "RU") =>
  getActiveFingers(findKeyForChar(char, layout));

describe("getActiveFingers", () => {
  it("строчная буква — один палец своей зоны", () => {
    expect(fingersFor("а")).toEqual(["li"]);
    expect(fingersFor("о")).toEqual(["ri"]);
    expect(fingersFor("j", "EN")).toEqual(["ri"]);
  });

  it("заглавная буква левой руки — правый мизинец на Shift + палец буквы", () => {
    expect(fingersFor("А")).toEqual(["rp", "li"]);
  });

  it("заглавная буква правой руки — левый мизинец на Shift + палец буквы", () => {
    expect(fingersFor("О")).toEqual(["lp", "ri"]);
  });

  it("пробел — большой палец", () => {
    expect(fingersFor(" ")).toEqual(["thumb"]);
  });

  it("нет подсказки — нет подсвеченных пальцев", () => {
    expect(getActiveFingers(null)).toEqual([]);
  });

  it("не падает на символе, которого нет в раскладке", () => {
    expect(() => fingersFor("@", "RU")).not.toThrow();
    expect(fingersFor("€", "RU")).toEqual([]);
  });
});
