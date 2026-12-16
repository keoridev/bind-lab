import { afterEach, describe, expect, it, vi } from "vitest";
import { describeCapture } from "./describe";
import { isTauri, setSystemCapture, subscribe } from "./bridge";
import { isReplayedEvent, replayIntoPage } from "./replay";
import { DISABLED_STATUS, type SystemKeyEvent } from "./types";

const winE: SystemKeyEvent = {
  code: "KeyE",
  vkCode: 0x45,
  scanCode: 0x12,
  key: "E",
  type: "keydown",
  repeat: false,
  modifiers: { ctrl: false, alt: false, shift: false, win: true, capsLock: false },
  prevented: true,
  timeMs: 0,
  source: "system",
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("в обычном браузере", () => {
  it("Tauri не обнаружен и вызовы ничего не делают", async () => {
    expect(isTauri()).toBe(false);
    await expect(setSystemCapture(true)).resolves.toBeNull();
  });
});

describe("subscribe", () => {
  it("отписывается, даже если listen вернулся после размонтирования", async () => {
    const unlisten = vi.fn();
    let resolve: (fn: () => void) => void = () => undefined;
    const stop = subscribe(() => new Promise((r) => (resolve = r)));
    stop();
    resolve(unlisten);
    await Promise.resolve();
    await Promise.resolve();
    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  it("отписывается при размонтировании после подписки", async () => {
    const unlisten = vi.fn();
    const stop = subscribe(() => Promise.resolve(unlisten));
    await Promise.resolve();
    await Promise.resolve();
    stop();
    expect(unlisten).toHaveBeenCalledTimes(1);
  });

  it("не падает, если подписаться не удалось", async () => {
    const stop = subscribe(() => Promise.reject(new Error("нет Tauri")));
    await Promise.resolve();
    expect(() => stop()).not.toThrow();
  });
});

describe("replayIntoPage", () => {
  it("повторяет перехваченное нажатие как обычный keydown окна", () => {
    const seen: KeyboardEvent[] = [];
    const listener = (e: KeyboardEvent) => seen.push(e);
    window.addEventListener("keydown", listener);
    expect(replayIntoPage(winE)).toBe(true);
    window.removeEventListener("keydown", listener);

    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({ code: "KeyE", metaKey: true });
    expect(isReplayedEvent(seen[0])).toBe(true);
  });

  it("не дублирует нажатия, которые браузер получил сам", () => {
    expect(replayIntoPage({ ...winE, prevented: false })).toBe(false);
    expect(replayIntoPage({ ...winE, source: "browser" })).toBe(false);
  });
});

describe("describeCapture", () => {
  const base = { ...DISABLED_STATUS, supported: true };

  it("различает выключен / активен / нет фокуса / ошибка", () => {
    expect(describeCapture(base)).toMatchObject({ tone: "off", switchLabel: "ВЫКЛ" });
    expect(describeCapture({ ...base, enabled: true, hookActive: true, focused: true })).toMatchObject({
      tone: "active",
      switchLabel: "ВКЛ",
    });
    expect(describeCapture({ ...base, enabled: true, hookActive: true })).toMatchObject({ tone: "waiting" });
    expect(describeCapture({ ...base, enabled: true })).toMatchObject({ tone: "error" });
    expect(describeCapture({ ...base, lastError: "boom" })).toMatchObject({ tone: "error", hint: "boom" });
  });

  it("сообщает об аварийном выходе через Esc", () => {
    expect(describeCapture({ ...base, emergencyReleased: true }).label).toMatch(/Esc/);
  });

  it("вне Windows — недоступен", () => {
    expect(describeCapture(DISABLED_STATUS).label).toBe("Недоступен");
  });
});
