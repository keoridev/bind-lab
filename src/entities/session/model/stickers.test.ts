import { existsSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { addGameResult, EMPTY_GAME_STATS, mergeGameStats, sanitizeGameStats } from "./gameStats";
import { mergeStudentProgress, toStudentProgress } from "./mergeProgress";
import { computeStickers, freshStickers, type StickerSource } from "./stickers";
import { useSessionStore } from "./store";
import coloringPages from "../../../features/stickers/data/coloringPages.json";

const base: StickerSource = {
  completedLevelIds: [],
  activityDates: [],
  maxCombo: 0,
  mistakesMap: {},
  typingStats: { totalChars: 0, totalErrors: 0, totalTimeMs: 0, bestCpm: 0 },
  speedTestRecords: {},
  gameStats: EMPTY_GAME_STATS,
  seenStickers: [],
  levelRecords: {},
  secrets: [],
  artbook: {},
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
    // 1–3 марта 2026: воскресенье, понедельник, вторник
    expect(ids({ activityDates: ["2026-03-01", "2026-03-02", "2026-03-03"] })).toEqual(["streak_3", "day_weekend", "days_2", "day_march", "meme_medved"]);
    expect(ids({ activityDates: ["2026-12-31"] })).toEqual(["new_year", "day_dec31"]);
    // Быстрый урок из одного слова не в счёт, только проверка скорости
    expect(ids({ typingStats: { ...base.typingStats, bestCpm: 400 } })).toEqual([]);
    const record = { wpm: 32, cpm: 160, cps: 2.7, accuracy: 98 };
    expect(ids({ speedTestRecords: { words: record } })).toEqual(["speed_50", "speed_100", "speed_150", "meme_chipmunk", "meme_stonks", "meme_snail"]);
    expect(ids({ gameStats: { ...EMPTY_GAME_STATS, raceFinishes: 1, raceWins: 1 } })).toEqual(["race_finish", "race_win"]);
  });

  it("за особенные дни", () => {
    const day = (d: string) => ids({ activityDates: [d] }).filter((id) => id.startsWith("day_") || id === "meme_clown");
    expect(day("2026-09-01")).toEqual(["day_school"]);
    expect(day("2026-10-31")).toEqual(["day_weekend", "day_pumpkin"]);
    expect(day("2026-11-13")).toEqual(["day_friday13"]);
    expect(day("2026-11-12")).toEqual([]);
    expect(day("2027-01-01")).toEqual(["day_jan1"]);
    expect(day("2026-12-31")).toEqual(["day_dec31"]);
    expect(day("2027-03-08")).toEqual([]);
    expect(day("2027-04-01")).toEqual(["meme_clown"]);
    expect(day("2027-04-12")).toEqual(["day_space"]);
    expect(day("2027-08-31")).toEqual(["day_summer"]);
  });

  it("мемы, тайник и раскраски", () => {
    expect(ids({ typingStats: { ...base.typingStats, totalErrors: 25 } })).toEqual(["meme_frog_sad", "meme_not_stonks"]);
    expect(ids({ levelRecords: { typ_space: 2500 } })).toEqual(["meme_blink"]);
    expect(ids({ levelRecords: { typ_space: 130_000 } })).toEqual(["meme_sloth"]);
    expect(ids({ secrets: ["secret_goose"] })).toEqual(["secret_goose"]);
    const page = { fills: { 0: 1 }, stickers: [], done: false, at: 1 };
    expect(ids({ artbook: { frog: page } })).toEqual(["art_first"]);
    expect(ids({ artbook: { frog: { ...page, done: true } } })).toEqual(["art_first", "art_page"]);
  });

  it("наклейки за коллекцию не открывают друг друга, а раскрасок хватает на «Павлина»", () => {
    const plain = computeStickers(base).filter((s) => !/^collector|frog_gold/.test(s.id)).map((s) => s.id);
    const got = (n: number) => ids({ seenStickers: plain.slice(0, n) });
    expect(got(19)).toEqual([]);
    expect(got(20)).toEqual(["collector"]);
    expect(got(59)).toEqual(["collector", "collector_50"]);
    expect(got(100).sort()).toEqual(["collector", "collector_100", "collector_50", "meme_frog_gold"]);
    expect(got(150)).toContain("collector_150");
    expect(computeStickers(base).find((s) => s.id === "art_all")?.goal).toBe(coloringPages.length);
  });

  it("за возвращение после обрыва связи", () => {
    expect(ids({ gameStats: { ...EMPTY_GAME_STATS, comebacks: 1 } })).toEqual(["back_1"]);
    expect(computeStickers(base).find((s) => s.id === "back_1")?.page).toBe("games");
  });

  it("каждую можно получить: уроков, раскрасок и наклеек хватает", () => {
    const list = computeStickers(base);
    const lessons = list.find((s) => s.id === "all_course")!.goal;
    for (const s of list) if (/^Пройди \d+ урок(ов|а)?( |$|\.)/.test(s.how)) expect(s.goal, s.id).toBeLessThanOrEqual(lessons);
    for (const s of list) if (s.id.startsWith("collector")) expect(s.goal).toBeLessThan(list.length);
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
    store.getState().markStickersSeen(["class_win", "streak_3", "day_space"]);
    store.getState().findSecret("secret_goose");
    store.getState().saveArt("frog", { fills: { 3: 5 }, stickers: [], done: true });
    const saved = JSON.parse(JSON.stringify(toStudentProgress(store.getState())));
    store.getState().resetAllProgress();
    expect(store.getState().gameStats).toEqual(EMPTY_GAME_STATS);
    expect(store.getState().seenStickers).toEqual(["streak_3", "day_space"]);
    expect(store.getState().secrets).toEqual([]);
    expect(store.getState().artbook).toEqual({});
    store.setState(mergeStudentProgress(store.getState(), saved));
    expect(store.getState().gameStats.classWins).toBe(1);
    expect(store.getState().seenStickers.sort()).toEqual(["class_win", "day_space", "streak_3"]);
    expect(store.getState().secrets).toEqual(["secret_goose"]);
    expect(store.getState().artbook.frog).toMatchObject({ fills: { 3: 5 }, done: true });
  });
});
