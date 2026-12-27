import { describe, expect, it } from "vitest";
import { typingProblem } from "./typingProblem";

describe("подсказка при ошибке в гонке", () => {
  it("молчит, пока всё верно", () => {
    expect(typingProblem("окно", "", "RU")).toBeNull();
    expect(typingProblem("окно", "ок", "RU")).toBeNull();
  });
  it("узнаёт чужую раскладку", () => {
    expect(typingProblem("окно", "jr", "RU")).toContain("русский");
    expect(typingProblem("жизнь", ";", "RU")).toContain("русский");
    expect(typingProblem("apple", "ф", "EN")).toContain("английский");
  });
  it("узнаёт Caps Lock и маленькую букву в имени", () => {
    expect(typingProblem("окно", "О", "RU")).toContain("Caps Lock");
    expect(typingProblem("Анна", "а", "RU")).toContain("с большой");
  });
  it("в остальных случаях просит стереть", () => {
    expect(typingProblem("окно", "ов", "RU")).toContain("Backspace");
  });
});
