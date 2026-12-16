import { describe, expect, it } from "vitest";
import { ALL_LEVELS } from "@/entities/level";
import { needsCaptureMode } from "./captureMode";

const level = (id: string) => ALL_LEVELS.find((l) => l.id === id)!;

describe("режим тренажёра (перехват системных клавиш)", () => {
  it("нужен там, где Windows или браузер забирают сочетание себе", () => {
    expect(needsCaptureMode(level("win1"))).toBe(true); // Win + E
    expect(needsCaptureMode(level("br1"))).toBe(true); // Ctrl + T
    expect(needsCaptureMode(level("br5"))).toBe(true); // Ctrl + W
  });

  it("не нужен для печати и обычной правки текста", () => {
    expect(needsCaptureMode(level("typ_touch_pos"))).toBe(false);
    expect(needsCaptureMode(level("np2"))).toBe(false); // Ctrl + A
  });
});
