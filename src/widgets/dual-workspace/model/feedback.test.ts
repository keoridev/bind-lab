import { describe, expect, it } from "vitest";
import {
  diagnoseNotepadIssue,
  diffEdit,
  diffKeep,
  diffExpectedText,
  isEditLevel,
  getNotepadChecklist,
} from "./feedback";

describe("сверка Блокнота с образцом и диагностика ошибок", () => {
  it("определяет строчную букву вместо заглавной", () => {
    const res = diagnoseNotepadIssue("np1", "Привет World", "привет", "RU", false);
    expect(res?.kind).toBe("warning");
    expect(res?.message).toContain("заглавная буква");
    expect(res?.message).toContain("Shift");
  });

  it("определяет строчную w вместо заглавной W в World", () => {
    const res = diagnoseNotepadIssue(
      "np1",
      "Привет World",
      "Привет world",
      "EN",
      false
    );
    expect(res?.kind).toBe("warning");
    expect(res?.message).toContain("«W»");
  });

  it("подсказывает переключить раскладку при вводе кириллицы вместо латиницы", () => {
    const res = diagnoseNotepadIssue(
      "np1",
      "Привет World",
      "Привет Ц",
      "RU",
      false
    );
    expect(res?.kind).toBe("warning");
    expect(res?.message).toContain("EN");
  });

  it("подсвечивает совпадение и расхождение в diffExpectedText", () => {
    const diff = diffExpectedText("Привет World", "Привет w");
    expect(diff.matched).toBe("Привет ");
    expect(diff.hasMismatch).toBe(true);
    expect(diff.mismatchExpected).toBe("W");
    expect(diff.mismatchActual).toBe("w");
  });

  it("отмечает выполненные шаги в чек-листе np1", () => {
    const steps = getNotepadChecklist(
      "np1",
      [],
      "Привет ",
      "EN",
      false,
      diffExpectedText("Привет World", "Привет ")
    );
    expect(steps[0].done).toBe(true);
    expect(steps[1].done).toBe(true);
    expect(steps[2].active).toBe(true);
  });
});

describe("правка готового текста (np20): «было → должно стать»", () => {
  const start = "Список дел:\nСделать уроки\nПогулять с собакой\nПочитать книгу";
  const expected = "Список дел:\nСделать уроки (срочно)\nПогулять с собакой\nПочитать книгу";

  it("считает уровень правкой, если старт отличается от образца", () => {
    expect(isEditLevel(start, expected)).toBe(true);
    expect(isEditLevel("", expected)).toBe(false);
    expect(isEditLevel(expected, expected)).toBe(false);
  });

  it("находит, что именно добавить", () => {
    const d = diffEdit(start, expected);
    expect(d.removed).toBe("");
    expect(d.added).toBe(" (срочно)");
  });

  it("до первого нажатия не ругается на «пробел», а предлагает идти по шагам", () => {
    const res = diagnoseNotepadIssue("np20", expected, start, "RU", false, start);
    expect(res?.kind).toBe("hint");
    expect(res?.message).toContain("не менялся");
  });

  it("подсказывает, чего не хватает", () => {
    const res = diagnoseNotepadIssue(
      "np20",
      expected,
      start.replace("уроки", "уроки (сроч"),
      "RU",
      false,
      start,
    );
    expect(res?.message).toContain("Не хватает");
  });

  it("при лишнем фрагменте просит удалить его", () => {
    const res = diagnoseNotepadIssue("np20", expected, expected + "!!", "RU", false, start);
    expect(res?.message).toContain("Лишний");
  });

  it("np5: показывает замену испорченного фрагмента", () => {
    const d = diffEdit("Важный отчет: [СБОЙ_ДАННЫХ_###]", "Важный отчет: система работает стабильно и без сбоев.");
    expect(d.prefix).toBe("Важный отчет: ");
    expect(d.removed).toBe("[СБОЙ_ДАННЫХ_###]");
    expect(d.added).toBe("система работает стабильно и без сбоев.");
  });
});

describe("«оставь только …»", () => {
  it("находит, что остаётся внутри стартового текста", () => {
    const k = diffKeep("Журнал #1\nСЕКРЕТ: SYS-1\nконец", "SYS-1");
    expect(k).toEqual({ before: "Журнал #1\nСЕКРЕТ: ", kept: "SYS-1", after: "\nконец" });
  });
  it("не срабатывает, если образца нет в старте", () => {
    expect(diffKeep("abc", "xyz")).toBeNull();
  });
});
