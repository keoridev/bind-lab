import { describe, expect, it } from "vitest";
import {
  keyFilterOf,
  matchesKeyFilter,
  searchKeyCodes,
  searchTokens,
} from "./keyEncyclopedia";
import { KEYBOARD_ROWS } from "./typingData";

describe("фильтры клавиш", () => {
  it("каждая клавиша попадает ровно в одну категорию", () => {
    for (const key of KEYBOARD_ROWS.flat()) {
      const cat = keyFilterOf(key.code);
      expect(["basic", "modifiers", "navigation", "editing"]).toContain(cat);
      expect(matchesKeyFilter(key.code, cat)).toBe(true);
      expect(matchesKeyFilter(key.code, "all")).toBe(true);
    }
  });

  it("разносит клавиши по смыслу", () => {
    expect(keyFilterOf("ShiftLeft")).toBe("modifiers");
    expect(keyFilterOf("ControlRight")).toBe("modifiers");
    expect(keyFilterOf("ArrowUp")).toBe("navigation");
    expect(keyFilterOf("Tab")).toBe("navigation");
    expect(keyFilterOf("Backspace")).toBe("editing");
    expect(keyFilterOf("Delete")).toBe("editing");
    expect(keyFilterOf("KeyA")).toBe("basic");
    expect(keyFilterOf("Enter")).toBe("basic");
  });
});

describe("поиск клавиш", () => {
  it("пустой запрос подходит всем клавишам", () => {
    expect(searchKeyCodes("  ", "RU").size).toBe(KEYBOARD_ROWS.flat().length);
  });

  it("«ctrl+c» и «Ctrl C» — один и тот же запрос", () => {
    expect(searchTokens("Ctrl+C")).toEqual(searchTokens("ctrl  c"));
  });

  it("находит клавишу по сочетанию", () => {
    expect(searchKeyCodes("ctrl+c", "RU").has("KeyC")).toBe(true);
    expect(searchKeyCodes("ctrl+c", "EN").has("KeyC")).toBe(true);
  });

  it("«ctrl+c» находит только клавишу C, а не всё с Ctrl", () => {
    const found = searchKeyCodes("ctrl+c", "RU");
    expect(found.has("KeyC")).toBe(true);
    expect(found.has("Backspace")).toBe(false);
    expect(found.has("Delete")).toBe(false);
    expect(found.has("Escape")).toBe(false);
  });

  it("находит клавишу по названию", () => {
    expect(searchKeyCodes("delete", "RU").has("Delete")).toBe(true);
    expect(searchKeyCodes("пробел", "RU").has("Space")).toBe(true);
  });

  it("на бессмыслицу ничего не находит", () => {
    expect(searchKeyCodes("qqqzzzxxx", "EN").size).toBe(0);
  });
});
