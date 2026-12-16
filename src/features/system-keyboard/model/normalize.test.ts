import { describe, expect, it } from "vitest";
import {
  comboTokens,
  domKeyFor,
  formatCombo,
  fromDomEvent,
  matchesCombo,
  toKeyboardEventInit,
} from "./normalize";
import { parseCaptureStatus, parseKeyPayload, type SystemKeyEvent } from "./types";

function systemEvent(code: string, mods: Partial<SystemKeyEvent["modifiers"]> = {}, prevented = true): SystemKeyEvent {
  return {
    code,
    vkCode: 0,
    scanCode: 0,
    key: code,
    type: "keydown",
    repeat: false,
    modifiers: { ctrl: false, alt: false, shift: false, win: false, capsLock: false, ...mods },
    prevented,
    timeMs: 0,
    source: "system",
  };
}

describe("domKeyFor", () => {
  it("даёт имена модификаторов как в браузере", () => {
    expect(domKeyFor("ControlLeft", false)).toBe("Control");
    expect(domKeyFor("MetaRight", false)).toBe("Meta");
    expect(domKeyFor("AltLeft", false)).toBe("Alt");
  });

  it("учитывает Shift и Caps Lock для букв", () => {
    expect(domKeyFor("KeyE", false)).toBe("e");
    expect(domKeyFor("KeyE", true)).toBe("E");
    expect(domKeyFor("KeyE", false, true)).toBe("E");
    expect(domKeyFor("KeyE", true, true)).toBe("e");
  });

  it("знает цифры, пунктуацию и именованные клавиши", () => {
    expect(domKeyFor("Digit1", true)).toBe("!");
    expect(domKeyFor("Slash", false)).toBe("/");
    expect(domKeyFor("Tab", false)).toBe("Tab");
    expect(domKeyFor("F4", false)).toBe("F4");
    expect(domKeyFor("Space", false)).toBe(" ");
  });
});

describe("toKeyboardEventInit", () => {
  it("переносит модификаторы: Win → metaKey", () => {
    const init = toKeyboardEventInit(systemEvent("KeyE", { win: true }));
    expect(init).toMatchObject({ code: "KeyE", key: "e", metaKey: true, ctrlKey: false, bubbles: true });
  });

  it("выставляет location для левых и правых модификаторов", () => {
    expect(toKeyboardEventInit(systemEvent("AltLeft", { alt: true })).location).toBe(1);
    expect(toKeyboardEventInit(systemEvent("ControlRight", { ctrl: true })).location).toBe(2);
    expect(toKeyboardEventInit(systemEvent("KeyT")).location).toBe(0);
  });
});

describe("сочетания", () => {
  it("собирает токены в формате уровней", () => {
    expect(comboTokens(systemEvent("KeyL", { ctrl: true }))).toEqual(["ctrl", "KeyL"]);
    expect(comboTokens(systemEvent("KeyE", { win: true }))).toEqual(["meta", "KeyE"]);
    // Сам модификатор не дублируется
    expect(comboTokens(systemEvent("AltLeft", { alt: true }))).toEqual(["alt"]);
  });

  it("форматирует для интерфейса", () => {
    expect(formatCombo(systemEvent("KeyT", { ctrl: true }))).toBe("Ctrl + T");
    expect(formatCombo(systemEvent("Tab", { alt: true }))).toBe("Alt + Tab");
    expect(formatCombo(systemEvent("KeyE", { win: true }))).toBe("Win + E");
    expect(formatCombo(systemEvent("MetaLeft", { win: true }))).toBe("Win");
    expect(formatCombo(systemEvent("ControlLeft", { ctrl: true, shift: true }))).toBe("Ctrl + Shift");
  });

  it("сверяет с ожидаемым сочетанием без лишних модификаторов", () => {
    expect(matchesCombo(systemEvent("KeyL", { ctrl: true }), ["ctrl", "KeyL"])).toBe(true);
    expect(matchesCombo(systemEvent("KeyL", { ctrl: true, shift: true }), ["ctrl", "KeyL"])).toBe(false);
    expect(matchesCombo({ ...systemEvent("KeyL", { ctrl: true }), type: "keyup" }, ["ctrl", "KeyL"])).toBe(false);
  });
});

describe("fromDomEvent", () => {
  it("приводит браузерное событие к общему формату", () => {
    const event = new KeyboardEvent("keydown", { code: "KeyT", key: "t", ctrlKey: true });
    expect(fromDomEvent(event)).toMatchObject({
      code: "KeyT",
      key: "T",
      type: "keydown",
      prevented: false,
      source: "browser",
      vkCode: null,
      modifiers: { ctrl: true, alt: false, shift: false, win: false },
    });
  });
});

describe("проверка данных из Rust", () => {
  const payload = {
    code: "KeyE",
    vkCode: 0x45,
    scanCode: 0x12,
    key: "E",
    type: "keydown",
    repeat: false,
    modifiers: { ctrl: false, alt: false, shift: false, win: true, capsLock: false },
    prevented: true,
    timeMs: 100,
  };

  it("принимает корректное событие и помечает источник", () => {
    expect(parseKeyPayload(payload)).toMatchObject({ code: "KeyE", source: "system", prevented: true });
  });

  it("отбрасывает событие неизвестного формата", () => {
    expect(parseKeyPayload({ ...payload, type: "keypress" })).toBeNull();
    expect(parseKeyPayload(null)).toBeNull();
  });

  it("разбирает статус", () => {
    const status = {
      supported: true,
      enabled: true,
      hookActive: true,
      focused: false,
      emergencyReleased: false,
      lastError: null,
    };
    expect(parseCaptureStatus(status)).toEqual(status);
    expect(parseCaptureStatus({ enabled: true })).toBeNull();
  });
});
