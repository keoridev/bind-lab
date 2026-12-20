import { describe, expect, it } from "vitest";
import {
  analyzeSpeedTimeline,
  buildSpeedTimeline,
  computeCharBottlenecks,
  computeRunAchievements,
  computeSpeedStats,
  countCorrectChars,
  countCorrectWords,
  type SpeedKeyEvent,
} from "./speedStats";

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
    expect(s).toMatchObject({
      chars: 11,
      words: 3,
      seconds: 6,
      charsPerMin: 110,
      wordsPerMin: 30,
      accuracy: 92,
    });
  });

  it("до первого нажатия точность 100%, а время не меньше полсекунды", () => {
    const s = computeSpeedStats({
      typed: "",
      target: "кот",
      totalKeystrokes: 0,
      correctKeystrokes: 0,
      elapsedMs: 0,
    });
    expect(s.accuracy).toBe(100);
    expect(s.seconds).toBe(0.5);
    expect(s.charsPerMin).toBe(0);
  });

  it("строит посекундный график и находит просадку скорости", () => {
    const events: SpeedKeyEvent[] = [
      // Сек 1–2: быстрый набор (10 верных нажатий)
      ...Array.from({ length: 10 }, (_, i) => ({
        expected: "а",
        correct: true,
        deltaMs: 150,
        atMs: 100 + i * 180,
      })),
      // Сек 3–4: просадка и 2 опечатки
      { expected: "ж", correct: false, deltaMs: 500, atMs: 2400 },
      { expected: "ж", correct: false, deltaMs: 450, atMs: 2850 },
      { expected: "ж", correct: true, deltaMs: 400, atMs: 3250 },
    ];
    const timeline = buildSpeedTimeline(events, 4000);
    expect(timeline).toHaveLength(4);
    expect(timeline[2].errors).toBe(2);

    const { worstDip, consistency } = analyzeSpeedTimeline(timeline, 200);
    expect(worstDip).not.toBeNull();
    expect(worstDip?.second).toBeGreaterThanOrEqual(3);
    expect(consistency).toBeGreaterThanOrEqual(0);
    expect(consistency).toBeLessThanOrEqual(100);
  });

  it("выделяет проблемные клавиши по опечаткам и задержке", () => {
    const events: SpeedKeyEvent[] = [
      { expected: "о", correct: true, deltaMs: 140, atMs: 140 },
      { expected: "ж", correct: false, deltaMs: 420, atMs: 560 },
      { expected: "ж", correct: false, deltaMs: 390, atMs: 950 },
      { expected: "ж", correct: true, deltaMs: 350, atMs: 1300 },
      { expected: " ", correct: true, deltaMs: 310, atMs: 1610 },
    ];
    const bottlenecks = computeCharBottlenecks(events);
    expect(bottlenecks[0]).toMatchObject({ label: "Ж", mistakes: 2 });
    expect(bottlenecks.some((b) => b.label === "Пробел")).toBe(true);
  });

  it("выдаёт поздравление-рекорд и достижения за заезд", () => {
    const badges = computeRunAchievements({
      stats: {
        chars: 120,
        words: 20,
        seconds: 20,
        charsPerMin: 360,
        wordsPerMin: 60,
        accuracy: 100,
      },
      mistakes: 0,
      isNewRecord: true,
      prevBestCpm: 310,
      consistency: 88,
    });
    expect(badges.map((b) => b.id)).toEqual(
      expect.arrayContaining(["new_record", "flawless", "turbo", "rhythm"])
    );
    expect(badges.find((b) => b.id === "new_record")?.desc).toContain("+50");
  });
});
