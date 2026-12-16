import { describe, expect, it } from "vitest";
import { ALL_DECK_KEYS, findDeckKey } from "./keyboardDeck";
import { getKeyInfo, KEY_ZONES } from "./keyInfo";
import { KEYBOARD_ROWS } from "./typingData";

describe("схема клавиатуры", () => {
  it("коды клавиш уникальны", () => {
    const codes = ALL_DECK_KEYS.map((k) => k.code);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it("все клавиши основного блока есть на схеме с теми же пальцами", () => {
    for (const k of KEYBOARD_ROWS.flat()) {
      if (k.code === "Delete") continue;
      expect(findDeckKey(k.code)?.finger, k.code).toBeDefined();
    }
    expect(findDeckKey("KeyF")?.finger).toBe("li");
    expect(findDeckKey("Space")?.finger).toBe("thumb");
  });

  it("зоны ссылаются только на существующие клавиши", () => {
    for (const zone of KEY_ZONES) {
      for (const code of zone.codes) expect(findDeckKey(code), `${zone.id}:${code}`).toBeDefined();
    }
  });
});

describe("getKeyInfo", () => {
  it("буква: обе раскладки, палец и сочетания", () => {
    const info = getKeyInfo("KeyC", "RU");
    expect(info?.caps).toEqual({ ru: "с", en: "c" });
    expect(info?.fingerLabel).toBe("Левый средний");
    expect(info?.hotkeys[0].combo).toBe("Ctrl + C");
  });

  it("служебная клавиша описана", () => {
    const info = getKeyInfo("ShiftLeft");
    expect(info?.title).toBe("Shift");
    expect(info?.hotkeys.length).toBeGreaterThan(0);
  });

  it("неизвестный код даёт null", () => {
    expect(getKeyInfo("AudioVolumeUp")).toBeNull();
  });

  it("у каждой клавиши схемы есть карточка", () => {
    for (const k of ALL_DECK_KEYS) {
      const info = getKeyInfo(k.code);
      expect(info, k.code).not.toBeNull();
      expect(info?.role.length, k.code).toBeGreaterThan(3);
    }
  });
});
