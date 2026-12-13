import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { findKeyForChar, TYPING_EXERCISES } from "./typingData";

describe("упражнения печати", () => {
  it("у каждого уровня печати есть упражнение", () => {
    for (const level of LEVELS_BY_TOPIC.typing) {
      expect(TYPING_EXERCISES[level.id], level.id).toBeDefined();
    }
  });

  it("каждый символ упражнения есть на виртуальной клавиатуре", () => {
    for (const [id, ex] of Object.entries(TYPING_EXERCISES)) {
      const variants: ["RU" | "EN", string][] = ex.forcedLayout
        ? [[ex.forcedLayout, ex.forcedLayout === "RU" ? ex.ru : ex.en]]
        : [["RU", ex.ru], ["EN", ex.en]];
      for (const [layout, text] of variants) {
        for (const ch of text) {
          expect(findKeyForChar(ch, layout), `${id} ${layout} «${ch}»`).not.toBeNull();
        }
      }
    }
  });
});
