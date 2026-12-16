import { describe, expect, it } from "vitest";
import {
  computeAchievements,
  computeStreakStats,
  getLocalDateKey,
} from "./streak";

describe("стрики и календарь активности", () => {
  it("считает текущий и лучший стрик подряд", () => {
    const now = new Date(2026, 11, 17); // 2026-12-17
    const stats = computeStreakStats(
      ["2026-12-10", "2026-12-11", "2026-12-15", "2026-12-16", "2026-12-17"],
      now
    );
    expect(stats.practicedToday).toBe(true);
    expect(stats.currentStreak).toBe(3);
    expect(stats.bestStreak).toBe(3);
    expect(stats.totalActiveDays).toBe(5);
    expect(stats.last28Days).toHaveLength(28);
    expect(stats.last28Days[27].date).toBe(getLocalDateKey(now));
    expect(stats.last28Days[27].active).toBe(true);
  });

  it("сохраняет стрик, если вчера занимался, а сегодня ещё нет", () => {
    const now = new Date(2026, 11, 17);
    const stats = computeStreakStats(["2026-12-15", "2026-12-16"], now);
    expect(stats.practicedToday).toBe(false);
    expect(stats.currentStreak).toBe(2);
  });

  it("сбрасывает текущий стрик при пропуске дня, но хранит лучший", () => {
    const now = new Date(2026, 11, 17);
    const stats = computeStreakStats(
      ["2026-12-10", "2026-12-11", "2026-12-12"],
      now
    );
    expect(stats.currentStreak).toBe(0);
    expect(stats.bestStreak).toBe(3);
  });

  it("открывает достижения при достижении порогов", () => {
    const list = computeAchievements({
      completedLevelIds: ["typ_space"],
      bestStreak: 3,
      maxCombo: 5,
      typingStats: { totalChars: 100, totalErrors: 0, totalTimeMs: 30000, bestCpm: 160 },
      speedTestRecords: {},
    });
    const byId = Object.fromEntries(list.map((a) => [a.id, a]));
    expect(byId.first_step.unlocked).toBe(true);
    expect(byId.streak_3.unlocked).toBe(true);
    expect(byId.combo_5.unlocked).toBe(true);
    expect(byId.speed_150.unlocked).toBe(true);
    expect(byId.streak_7.unlocked).toBe(false);
  });
});
