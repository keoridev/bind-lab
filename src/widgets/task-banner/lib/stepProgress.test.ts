import { describe, expect, it } from "vitest";
import { computeStepStates } from "./stepProgress";

const steps = [
  "Кликни в правый Блокнот.",
  "Нажми Ctrl + A — выделится весь текст.",
  "Скопируй: Ctrl + C.",
];
const groups = [{ labels: ["Ctrl", "A"] }, { labels: ["Ctrl", "C"] }];

describe("computeStepStates", () => {
  it("в начале текущий — первый шаг без комбинации", () => {
    expect(computeStepStates(steps, groups, ["none", "none"], false)).toEqual([
      "current", "upcoming", "upcoming",
    ]);
  });

  it("когда игрок взялся за комбинацию, подготовительный шаг закрыт", () => {
    expect(computeStepStates(steps, groups, ["touched", "none"], false)).toEqual([
      "done", "current", "upcoming",
    ]);
  });

  it("после первой комбинации активен следующий шаг", () => {
    expect(computeStepStates(steps, groups, ["done", "none"], false)).toEqual([
      "done", "done", "current",
    ]);
  });

  it("при успехе всё выполнено", () => {
    expect(computeStepStates(steps, groups, ["done", "done"], true)).toEqual([
      "done", "done", "done",
    ]);
  });

  it("шаг после последней комбинации становится текущим", () => {
    const s = ["Нажми Ctrl + A.", "Напечатай «World»."];
    expect(computeStepStates(s, [{ labels: ["Ctrl", "A"] }], ["done"], false)).toEqual([
      "done", "current",
    ]);
  });

  it("«или»: достаточно любой из комбинаций", () => {
    const s = ["Переключи: Alt + Shift или Win + Пробел.", "Допиши «World»."];
    const g = [{ labels: ["Alt", "Shift"] }, { labels: ["Win", "Пробел"] }];
    expect(computeStepStates(s, g, ["done", "none"], false)).toEqual(["done", "current"]);
  });

  it("без комбинаций в шагах возвращает null", () => {
    expect(computeStepStates(["Напечатай «кот»."], [{ labels: ["Пробел"] }], ["none"], false)).toBeNull();
  });
});
