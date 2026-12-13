import { describe, expect, it } from "vitest";
import { matchesIgnoringLayout, ruToLatin } from "./layoutConvert";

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
