import { describe, expect, it } from "vitest";
import { computeSpeedStats, countCorrectChars, countCorrectWords } from "./speedStats";

describe("проверка скорости", () => {
  it("считает верные символы по позициям", () => {
    expect(countCorrectChars("кот дрм", "кот дом")).toBe(6);
  });

  it("слово засчитывается, только если напечатано целиком и верно", () => {
    expect(countCorrectWords("кот дом ле", "кот дом лес мир")).toBe(2);
    expect(countCorrectWords("кот дам лес", "кот дом лес мир")).toBe(2);
    expect(countCorrectWords("", "кот дом")).toBe(0);
  });

  it("скорость, секунды и точность", () => {
    const s = computeSpeedStats({
      typed: "кот дом лес",
      target: "кот дом лес мир",
      totalKeystrokes: 12,
      correctKeystrokes: 11,
      elapsedMs: 6000,
    });
    expect(s).toMatchObject({ chars: 11, words: 3, seconds: 6, charsPerMin: 110, wordsPerMin: 30, accuracy: 92 });
  });

  it("до первого нажатия точность 100%, а время не меньше полсекунды", () => {
    const s = computeSpeedStats({ typed: "", target: "кот", totalKeystrokes: 0, correctKeystrokes: 0, elapsedMs: 0 });
    expect(s.accuracy).toBe(100);
    expect(s.seconds).toBe(0.5);
    expect(s.charsPerMin).toBe(0);
  });
});
