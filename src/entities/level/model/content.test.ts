import { afterEach, describe, expect, it } from "vitest";
import { applyLevelContent, getNotepadDrillOverride, isCustomLevelId, makeCustomLevelId } from "./content";
import { ALL_LEVELS, LEVELS_BY_TOPIC } from "./levels";

const text = (title: string) => ({
  title,
  desc: "Описание",
  life: "Зачем",
  comboLabel: "Ctrl",
  steps: ["Шаг"],
});

afterEach(() => {
  applyLevelContent([]);
});

describe("уровни из админки", () => {
  it("правка встроенного уровня меняет тексты, снятая правка возвращает исходные", () => {
    const before = LEVELS_BY_TOPIC.notepad.find((l) => l.id === "np17")!.title;
    applyLevelContent([{ id: "np17", topic: "notepad", position: 0, is_custom: false, data: text("Новое имя") }]);
    expect(LEVELS_BY_TOPIC.notepad.find((l) => l.id === "np17")!.title).toBe("Новое имя");
    expect(ALL_LEVELS.find((l) => l.id === "np17")!.title).toBe("Новое имя");
    applyLevelContent([]);
    expect(LEVELS_BY_TOPIC.notepad.find((l) => l.id === "np17")!.title).toBe(before);
  });

  it("новый уровень Блокнота встаёт в конец и отдаёт свои данные правки", () => {
    const count = LEVELS_BY_TOPIC.notepad.length;
    const drill = { source: "Сделай", start: "аб|", expected: "абв" };
    applyLevelContent([
      { id: "np_c_1", topic: "notepad", position: 1, is_custom: true, data: { ...text("Свой"), drill } },
    ]);
    const list = LEVELS_BY_TOPIC.notepad;
    expect(list).toHaveLength(count + 1);
    expect(list.at(-1)!.id).toBe("np_c_1");
    expect(list.at(-1)!.order).toBe(count + 1);
    expect(getNotepadDrillOverride("np_c_1")).toEqual(drill);
  });

  it("новый уровень «Почини код» встаёт в конец своего этапа", () => {
    const stage = LEVELS_BY_TOPIC.fixcode[0].stageLabel!;
    const lastOfStage = LEVELS_BY_TOPIC.fixcode.filter((l) => l.stageLabel === stage).at(-1)!;
    applyLevelContent([
      { id: "fc_c_1", topic: "fixcode", position: 1, is_custom: true, data: { ...text("Свой"), stageLabel: stage, fixcode: {} } },
    ]);
    const ids = LEVELS_BY_TOPIC.fixcode.map((l) => l.id);
    expect(ids.indexOf("fc_c_1")).toBe(ids.indexOf(lastOfStage.id) + 1);
  });

  it("битые строки пропускает", () => {
    const count = LEVELS_BY_TOPIC.notepad.length;
    applyLevelContent([{ id: "np_c_2", topic: "notepad", data: { title: "" } }, null, "мусор"]);
    expect(LEVELS_BY_TOPIC.notepad).toHaveLength(count);
  });

  it("id новых уровней узнаются по префиксу", () => {
    expect(isCustomLevelId(makeCustomLevelId("notepad"))).toBe(true);
    expect(isCustomLevelId(makeCustomLevelId("fixcode"))).toBe(true);
    expect(isCustomLevelId("np5")).toBe(false);
  });
});
