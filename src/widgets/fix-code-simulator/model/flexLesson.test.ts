import { describe, expect, it } from "vitest";
import {
  applyOption,
  buildFlexCss,
  cardCount,
  DEFAULT_FLEX,
  describeAxes,
  FLEX_STEPS,
  stateForStep,
} from "./flexLesson";

describe("мини-курс Flexbox", () => {
  it("у каждого урока с переключателем есть варианты с объяснением", () => {
    for (const step of FLEX_STEPS) {
      if (!step.prop) continue;
      expect(step.options && step.options.length >= 2).toBe(true);
      for (const o of step.options!) expect(o.explain.length).toBeGreaterThan(10);
    }
  });

  it("пока display: block, CSS показывает пустой блок", () => {
    expect(buildFlexCss(DEFAULT_FLEX)).toContain("обычный блок");
  });

  it("CSS содержит только изменённые свойства", () => {
    const s = applyOption(applyOption({ ...DEFAULT_FLEX, display: "flex" }, "justify", "center"), "gap", "12");
    expect(buildFlexCss(s)).toBe(".team {\n  display: flex;\n  justify-content: center;\n  gap: 12px;\n}");
  });

  it("оси меняются местами вместе с направлением", () => {
    const row = describeAxes({ ...DEFAULT_FLEX, display: "flex" });
    const col = describeAxes({ ...DEFAULT_FLEX, display: "flex", direction: "column" });
    expect(row?.main).toContain("слева направо");
    expect(col?.main).toContain("сверху вниз");
    expect(describeAxes(DEFAULT_FLEX)).toBeNull();
  });

  it("при переходе к осям flex включается сам, а на «переносе» контейнер узкий", () => {
    const wrapIdx = FLEX_STEPS.findIndex((s) => s.id === "wrap");
    const dirIdx = FLEX_STEPS.findIndex((s) => s.id === "direction");
    expect(stateForStep(DEFAULT_FLEX, dirIdx).display).toBe("flex");
    expect(stateForStep(DEFAULT_FLEX, wrapIdx).narrow).toBe(true);
    expect(stateForStep({ ...DEFAULT_FLEX, narrow: true }, dirIdx).narrow).toBe(false);
  });

  it("на «переносе» карточек больше, чем в остальных уроках", () => {
    expect(cardCount("wrap")).toBeGreaterThan(cardCount("justify"));
  });
});
