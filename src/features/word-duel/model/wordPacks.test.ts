import { describe, expect, it } from "vitest";
import {
  generateRoomCode,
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

  it("generateRoomCode генерирует короткий читаемый код", () => {
    const code = generateRoomCode(5);
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
  });
});
