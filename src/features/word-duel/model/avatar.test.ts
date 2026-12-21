import { describe, expect, it } from "vitest";
import { avatarHue, avatarInitial } from "./avatar";

describe("avatar", () => {
  it("оттенок стабилен и не зависит от регистра и пробелов", () => {
    expect(avatarHue("Маша")).toBe(avatarHue("  маша "));
    expect(avatarHue("Маша")).toBeGreaterThanOrEqual(0);
    expect(avatarHue("Маша")).toBeLessThan(360);
    expect(avatarHue("Маша")).not.toBe(avatarHue("Петя"));
  });
  it("первая буква заглавная, для пустого имени — вопрос", () => {
    expect(avatarInitial("аня")).toBe("А");
    expect(avatarInitial("  ")).toBe("?");
  });
});
