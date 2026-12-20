import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { draftFromLevel, draftToData, hasBuiltInLogic, newDraft, parseChecks } from "./draft";

describe("черновик админки", () => {
  it("заготовки новых уровней сразу сохраняемые", () => {
    expect(draftToData(newDraft("notepad")).errors).toEqual([]);
    expect(draftToData(newDraft("fixcode", "2 · Flexbox")).errors).toEqual([]);
  });

  it("каждый встроенный уровень открывается и сохраняется без ошибок", () => {
    for (const topic of ["notepad", "fixcode"] as const) {
      for (const level of LEVELS_BY_TOPIC[topic]) {
        const { errors } = draftToData(draftFromLevel(level, topic));
        expect(errors, level.id).toEqual([]);
      }
    }
  });

  it("уровни Блокнота со своей логикой правятся только текстами", () => {
    const np1 = LEVELS_BY_TOPIC.notepad.find((l) => l.id === "np1")!;
    const np17 = LEVELS_BY_TOPIC.notepad.find((l) => l.id === "np17")!;
    expect(hasBuiltInLogic(draftFromLevel(np1, "notepad"))).toBe(true);
    expect(hasBuiltInLogic(draftFromLevel(np17, "notepad"))).toBe(false);
  });

  it("ловит частые ошибки", () => {
    const np = { ...newDraft("notepad"), start: "а|б|в" };
    expect(draftToData(np).errors.join()).toContain("ровно один");

    const same = { ...newDraft("notepad"), start: "abc|", expected: "abc" };
    expect(draftToData(same).errors.join()).toContain("решится сам");

    const fc = { ...newDraft("fixcode", "x"), checksText: "[{" };
    expect(draftToData(fc).errors.join()).toContain("JSON");

    const noStage = newDraft("fixcode", "");
    expect(draftToData(noStage).errors.join()).toContain("этап");
  });

  it("проверки разбираются по схеме", () => {
    expect(parseChecks('[{"type":"sameRow","selectors":[".a"]}]').checks).toHaveLength(1);
    expect(parseChecks('[{"type":"nope"}]').error).toContain("Проверка №1");
    expect(parseChecks("[]").error).toBeTruthy();
  });
});
