import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "@/entities/level";
import { TEXT_DRILLS, parseDrillStart } from "./drills";
import { diagnoseNotepadIssue, diffExpectedText, getExpectedNotepadText, getNotepadChecklist } from "./feedback";

const NP16 = "Домашнее задание по русскому языку\nУпражнение ";
const START: Record<string, string> = {
  np4: "Строка 2\nСтрока 1",
  np6: "Версия файла: 1.0 (черновик)",
  np7: "текст_заметки",
  np8: "Я изучаю скучный старый метод",
  np11: "Мой компьютер работает всегда",
  np12: "Код XXX готов",
  np13: "Тест выполнен плохо",
  np14: "Система мусор сбой активна",
  np15: "Готово [удалить весь этот длинный хвост до конца строки]",
  np16: NP16,
  ...Object.fromEntries(Object.entries(TEXT_DRILLS).map(([id, d]) => [id, parseDrillStart(d.start).text])),
};
const steps = (id: string) => ALL_LEVELS.find((l) => l.id === id)!.steps;
const done = (id: string, text: string) => {
  const expected = getExpectedNotepadText(id, {})!;
  return getNotepadChecklist(id, steps(id), text, "RU", false, diffExpectedText(expected, text), START[id], expected).filter((s) => s.done).length;
};
/** «Курсор стоит…» — не действие, а описание: его выполнять не надо. */
const described = (id: string) => (/^(Курсор|Сейчас в Блокноте)/.test(steps(id)[0]) ? 1 : 0);

describe("галочки у шагов Блокнота", () => {
  it.each(Object.keys(START))("%s: пока ничего не сделано, ни одно действие не отмечено", (id) => {
    expect(done(id, START[id])).toBe(described(id));
  });

  it("np16: номер отмечается, когда он дописан, и дальше просим сохранить", () => {
    expect(done("np16", `${NP16}24`)).toBe(0);
    expect(done("np16", `${NP16}245`)).toBe(1);
    const say = (text: string) => diagnoseNotepadIssue("np16", `${NP16}245`, text, "RU", false, NP16)?.message;
    expect(say(NP16)).toContain("не менялся");
    expect(say(`${NP16}245`)).toContain("Ctrl");
  });

  it.each([
    ["np4", "Строка 2\n", 2],
    ["np7", ">>> текст_заметки", 2],
    ["np8", "Я изучаю быстр метод", 2],
    ["np18", `Иванов Петя${START.np18}`, 2],
    ["np28", "Шаг 2\nШаг 3", 2],
    ["np29", " Привет", 2],
    ["np30", "Ура, каникулы!\n", 2],
    ["np31", "Сегодня мы ходили в музй и видели динозавров", 2],
    ["np32", "Список покупок:\nхлеп\nмолоко\nмолоко\nсыр", 1],
    ["np32", "Список покупок:\nхлеб\nмолоко\nмолоко\nсыр", 2],
    ["np33", "Привет! Завтра завтра контрольная по по математике.", 1],
  ])("%s: «%s» — сделано шагов: %i", (id, text, n) => {
    expect(done(id, text)).toBe(n);
  });

  it("верный текст без нужного сочетания объясняем, а не молчим", () => {
    expect(diagnoseNotepadIssue("np9", "Код работает идеально", "Код работает идеально", "RU", false, "Код работает идеально баг")?.message).toContain("Ctrl + Backspace");
    expect(diagnoseNotepadIssue("np4", "Строка 1\nСтрока 2", "Строка 1\nСтрока 2", "RU", false, START.np4)?.message).toContain("Ctrl + X");
  });
});
