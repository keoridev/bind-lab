import { describe, expect, it } from "vitest";
import { segmentText } from "./textSegments";

describe("segmentText", () => {
  it("делит на слова, пробелы и переносы с исходными индексами", () => {
    expect(segmentText("кот дом\nок")).toEqual([
      { kind: "word", start: 0, text: "кот" },
      { kind: "space", index: 3 },
      { kind: "word", start: 4, text: "дом" },
      { kind: "newline", index: 7 },
      { kind: "word", start: 8, text: "ок" },
    ]);
  });

  it("каждый символ попадает ровно в один кусок", () => {
    const text = "Привет, мир!  Да\n\nнет";
    const covered = segmentText(text).reduce(
      (n, s) => n + (s.kind === "word" ? s.text.length : 1),
      0
    );
    expect(covered).toBe(text.length);
  });
});
