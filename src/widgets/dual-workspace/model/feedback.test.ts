import { describe, expect, it } from "vitest";
import {
  diagnoseNotepadIssue,
  diffExpectedText,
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
