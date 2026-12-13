import { describe, expect, it } from "vitest";
import { latinToRu, matchesIgnoringLayout, ruToLatin } from "./layoutConvert";

describe("перевод раскладки", () => {
  it("русские буквы на месте латинских", () => {
    expect(ruToLatin("ФЗШ")).toBe("API");
    expect(ruToLatin("ысрщщд")).toBe("school");
  });

  it("сравнение без учёта раскладки и регистра", () => {
    expect(matchesIgnoringLayout("фзш", "API")).toBe(true);
    expect(matchesIgnoringLayout("Api", "API")).toBe(true);
    expect(matchesIgnoringLayout("АПИ", "API")).toBe(false);
  });
});

describe("обратный перевод раскладки", () => {
  it("латиница на месте русских букв", () => {
    expect(latinToRu("rfkmr")).toBe("кальк");
  });
});
