import { describe, expect, it } from "vitest";
import {
  BOX_TASKS,
  isCorrect,
  parseAnswer,
  taskAnswer,
  taskCss,
  taskSolution,
} from "./boxMath";

const byId = (id: string) => BOX_TASKS.find((t) => t.id === id)!;

describe("Box Model: задачки", () => {
  it("ответы совпадают с ручным счётом", () => {
    expect(taskAnswer(byId("bm1"))).toBe(120);
    expect(taskAnswer(byId("bm2"))).toBe(180);
    expect(taskAnswer(byId("bm3"))).toBe(164);
    expect(taskAnswer(byId("bm4"))).toBe(162);
    expect(taskAnswer(byId("bm5"))).toBe(76);
    expect(taskAnswer(byId("bm6"))).toBe(200);
    expect(taskAnswer(byId("bm7"))).toBe(152);
    expect(taskAnswer(byId("bm8"))).toBe(260);
    expect(taskAnswer(byId("bm9"))).toBe(488);
  });

  it("разбор заканчивается правильным ответом", () => {
    for (const t of BOX_TASKS) {
      expect(taskSolution(t)).toContain(String(taskAnswer(t)));
    }
  });

  it("ответ можно писать с px и пробелами", () => {
    expect(parseAnswer(" 120px ")).toBe(120);
    expect(parseAnswer("120 px")).toBe(120);
    expect(parseAnswer("сто")).toBeNull();
    expect(isCorrect(byId("bm1"), "120")).toBe(true);
    expect(isCorrect(byId("bm1"), "100")).toBe(false);
  });

  it("в задаче «наоборот» width скрыта, в задаче на высоту показана height", () => {
    expect(taskCss(byId("bm8"))).toContain("width: ???");
    expect(taskCss(byId("bm5"))).toContain("height: 50px");
    expect(taskCss(byId("bm4"))).toContain("padding: 10px 30px");
  });
});
