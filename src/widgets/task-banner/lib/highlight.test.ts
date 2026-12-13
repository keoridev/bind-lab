import { describe, expect, it } from "vitest";
import { splitHighlights } from "./highlight";

const highlighted = (text: string) =>
  splitHighlights(text)
    .filter((p) => p.highlighted)
    .map((p) => p.text);

describe("splitHighlights", () => {
  it("подсвечивает комбинации клавиш", () => {
    expect(highlighted("Нажмите Ctrl + C, затем Win + E")).toEqual([
      "Ctrl + C",
      "Win + E",
    ]);
  });

  it("подсвечивает названия в ёлочках и одиночные клавиши", () => {
    expect(highlighted("Откройте «Проводник» и нажмите F5")).toEqual([
      "«Проводник»",
      "F5",
    ]);
  });

  it("находит кириллические клавиши ЛКМ/ПКМ", () => {
    expect(highlighted("Кликни ЛКМ, потом ПКМ")).toEqual(["ЛКМ", "ПКМ"]);
  });

  it("не подсвечивает части слов", () => {
    expect(highlighted("Tabletop и Endless")).toEqual([]);
  });

  it("сохраняет весь текст без потерь", () => {
    const text = "Зажми Shift + Home, затем Enter.";
    expect(splitHighlights(text).map((p) => p.text).join("")).toBe(text);
  });
});

describe("splitHighlights: границы слов", () => {
  it("не подсвечивает Win внутри Windows", () => {
    expect(highlighted("В браузере Windows нажмите Win + E")).toEqual(["Win + E"]);
  });

  it("подсвечивает одиночный модификатор", () => {
    expect(highlighted("кейкап Win (или «Пуск»)")).toEqual(["Win", "«Пуск»"]);
  });
});
