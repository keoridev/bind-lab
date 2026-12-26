import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addGameResult, EMPTY_GAME_STATS, mergeGameStats, sanitizeGameStats } from "./gameStats";
import { mergeStudentProgress, toStudentProgress } from "./mergeProgress";
import { computeStickers, freshStickers, type StickerSource } from "./stickers";
import { useSessionStore } from "./store";

const base: StickerSource = {
  completedLevelIds: [],
  activityDates: [],
  maxCombo: 0,
  mistakesMap: {},
  typingStats: { totalChars: 0, totalErrors: 0, totalTimeMs: 0, bestCpm: 0 },
  speedTestRecords: {},
  gameStats: EMPTY_GAME_STATS,
  seenStickers: [],
};
const ids = (s: Partial<StickerSource>) => freshStickers({ ...base, ...s }).map((x) => x.id);

describe("наклейки", () => {
  it("у новичка нет ни одной, у каждой есть свой рисунок", () => {
    const list = computeStickers(base);
    expect(list.filter((s) => s.unlocked)).toEqual([]);
    expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
    for (const s of list) expect(existsSync(`public/stickers/${s.id}.svg`), s.id).toBe(true);
    expect(readdirSync("public/stickers").filter((f) => f.endsWith(".svg"))).toHaveLength(list.length);
  });

  it("даются за урок, серию дней, скорость и игры", () => {
    expect(ids({ completedLevelIds: ["typ_space"], maxCombo: 1 })).toEqual(["first_step", "clean_1"]);
    expect(ids({ activityDates: ["2026-03-01", "2026-03-02", "2026-03-03"] })).toEqual(["streak_3"]);
    expect(ids({ activityDates: ["2026-12-31"] })).toEqual(["new_year"]);
    // Быстрый урок из одного слова не в счёт, только проверка скорости
    expect(ids({ typingStats: { ...base.typingStats, bestCpm: 400 } })).toEqual([]);
    const record = { wpm: 32, cpm: 160, cps: 2.7, accuracy: 98 };
    expect(ids({ speedTestRecords: { words: record } })).toEqual(["speed_100", "speed_150"]);
    expect(ids({ gameStats: { ...EMPTY_GAME_STATS, raceFinishes: 1, raceWins: 1 } })).toEqual(["race_finish", "race_win"]);
  });

  it("упорство: много ошибок, но урок пройден", () => {
    const mistakesMap = { typ_space: { combo: "", title: "", count: 12 } };
    expect(ids({ mistakesMap })).toEqual([]);
    expect(ids({ mistakesMap, completedLevelIds: ["typ_space"] })).toContain("persist");
  });

  it("полученная остаётся навсегда и второй раз не празднуется", () => {
    const list = computeStickers({ ...base, seenStickers: ["streak_7"] });
    expect(list.find((s) => s.id === "streak_7")?.unlocked).toBe(true);
    expect(ids({ seenStickers: ["streak_7"] })).toEqual([]);
  });

  it("счётчики складываются, рекорды сравниваются, мусор отбрасывается", () => {
    const one = addGameResult(EMPTY_GAME_STATS, { raceWins: 1, fallBestScore: 300 });
    const two = addGameResult(one, { raceWins: 1, fallBestScore: 200 });
    expect(two).toMatchObject({ raceWins: 2, fallBestScore: 300 });
    expect(mergeGameStats(one, two).raceWins).toBe(2);
    expect(sanitizeGameStats({ raceWins: -5, teamWins: "3", chainWins: 2.7, evil: 1 })).toEqual({ ...EMPTY_GAME_STATS, chainWins: 2 });
  });

  it("едут за учеником на другой компьютер и стираются при сбросе", () => {
    const store = useSessionStore;
    store.getState().recordGame({ classWins: 1 });
    store.getState().markStickersSeen(["class_win", "streak_3"]);
    const saved = JSON.parse(JSON.stringify(toStudentProgress(store.getState())));
    store.getState().resetAllProgress();
    expect(store.getState().gameStats).toEqual(EMPTY_GAME_STATS);
    expect(store.getState().seenStickers).toEqual(["streak_3"]);
    store.setState(mergeStudentProgress(store.getState(), saved));
    expect(store.getState().gameStats.classWins).toBe(1);
    expect(store.getState().seenStickers.sort()).toEqual(["class_win", "streak_3"]);
  });
});
