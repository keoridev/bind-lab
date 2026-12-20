import { describe, expect, it } from "vitest";
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  generateRoundWords,
  WORD_PACKS,
} from "./wordPacks";

describe("wordPacks для игры «Дуэль слов»", () => {
  it("все наборы непустые и без буквы ё (чтобы не путать детей)", () => {
    for (const pack of WORD_PACKS) {
      expect(pack.words.length).toBeGreaterThanOrEqual(30);
      for (const word of pack.words) {
        expect(word.includes("ё") || word.includes("Ё"), `${pack.id}: ${word}`).toBe(false);
      }
    }
  });

  it("generateRoundWords детерминирован по seed", () => {
    const a = generateRoundWords("names", 15, 424242);
    const b = generateRoundWords("names", 15, 424242);
    expect(a).toEqual(b);
    expect(a).toHaveLength(15);
  });

  it("код комнаты — 4 цифры, без ведущего нуля", () => {
    for (let i = 0; i < 50; i++) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[1-9]\d{3}$/);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  it("код комнаты чистится от пробелов и лишних знаков", () => {
    expect(normalizeRoomCode(" 12 34 ")).toBe("1234");
    expect(normalizeRoomCode("№1234567")).toBe("1234");
    expect(isValidRoomCode(normalizeRoomCode("12"))).toBe(false);
  });
});
