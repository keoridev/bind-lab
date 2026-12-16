import { describe, expect, it } from "vitest";
import {
  buildInitialWindows,
  isLevelSolved,
  nextWindowId,
  openWindow,
  targetKeyLabel,
} from "./windowModel";

describe("windowModel", () => {
  it("Win + D засчитывается, только когда свёрнуты все окна", () => {
    const { windows } = buildInitialWindows("win2");
    expect(isLevelSolved("win2", windows, "notes")).toBe(false);
    const minimized = windows.map((w) => ({ ...w, minimized: true }));
    expect(isLevelSolved("win2", minimized, "notes")).toBe(true);
  });

  it("openWindow разворачивает уже открытое окно, а не дублирует", () => {
    const once = openWindow([], "explorer", "Проводник", []);
    const hidden = once.map((w) => ({ ...w, minimized: true }));
    const again = openWindow(hidden, "explorer", "Проводник", []);
    expect(again).toHaveLength(1);
    expect(again[0].minimized).toBe(false);
    expect(isLevelSolved("win1", again, "explorer")).toBe(true);
  });

  it("Alt + Tab перебирает только несвёрнутые окна", () => {
    const windows = [
      ...openWindow([], "a", "A", []),
      { ...openWindow([], "b", "B", [])[0], minimized: true },
      ...openWindow([], "c", "C", []),
    ];
    expect(nextWindowId(windows, "a")).toBe("c");
    expect(nextWindowId(windows, "c")).toBe("a");
    expect(nextWindowId(windows.slice(0, 1), "a")).toBe("a");
  });

  it("берёт вторую клавишу сочетания для подсказки «Alt + …»", () => {
    expect(
      targetKeyLabel([
        { id: "meta", label: "Win" },
        { id: "KeyD", label: "D" },
      ])
    ).toBe("D");
    expect(targetKeyLabel([{ id: "meta", label: "Win" }])).toBeNull();
  });

  it("неизвестный уровень не засчитывается", () => {
    expect(isLevelSolved("nope", [], null)).toBe(false);
  });
});
