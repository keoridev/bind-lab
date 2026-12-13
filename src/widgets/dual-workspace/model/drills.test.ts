import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { countsAsPress, drillSolved, parseDrillStart, TEXT_DRILLS } from "./drills";

describe("уровни правки текста", () => {
  it("у каждого уровня с лимитом нажатий есть упражнение и оно ещё не решено", () => {
    const drillLevels = LEVELS_BY_TOPIC.notepad.filter((l) => l.masterPresses);
    expect(drillLevels.length).toBeGreaterThanOrEqual(16);
    for (const level of drillLevels) {
      const drill = TEXT_DRILLS[level.id];
      expect(drill, level.id).toBeDefined();
      const { text } = parseDrillStart(drill.start);
      expect(drillSolved(drill, text), level.id).toBe(false);
      expect(drillSolved(drill, drill.expected), level.id).toBe(true);
    }
  });

  it("маркер курсора убирается из текста", () => {
    expect(parseDrillStart("ab|cd")).toEqual({ text: "abcd", cursor: 2 });
  });

  it("лишние пробелы прощаются только где разрешено", () => {
    expect(drillSolved(TEXT_DRILLS.np29, "Привет мир ")).toBe(true);
    expect(drillSolved(TEXT_DRILLS.np29, "Привет  мир")).toBe(true);
    expect(drillSolved(TEXT_DRILLS.np19, "Я люблю читать  интересные книги")).toBe(false);
  });

  it("автоповтор и модификаторы не считаются нажатиями", () => {
    expect(countsAsPress({ key: "Shift", repeat: false })).toBe(false);
    expect(countsAsPress({ key: "ArrowLeft", repeat: true })).toBe(false);
    expect(countsAsPress({ key: "ArrowLeft", repeat: false })).toBe(true);
  });
});
