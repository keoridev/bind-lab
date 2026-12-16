import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC, TOTAL_ALL_LEVELS } from "@/entities/level";
import { buildModuleStats, buildResultReport } from "./report";

const win = LEVELS_BY_TOPIC.windows;
const typing0 = { totalChars: 0, totalErrors: 0, totalTimeMs: 0, bestCpm: 0 };

describe("buildResultReport", () => {
  it("пустой прогресс: 0 пройдено, точность 100%, скорость 0", () => {
    const r = buildResultReport({
      completedLevelIds: [],
      mistakesMap: {},
      typingStats: typing0,
    });
    expect(r).toMatchObject({ done: 0, total: TOTAL_ALL_LEVELS, accuracy: 100, cpm: 0 });
    expect(r.topMistakes).toEqual([]);
    expect(r.modules).toHaveLength(6);
  });

  it("считает скорость, точность и две главные ошибки", () => {
    const m = (n: number) => ({ combo: `c${n}`, title: `t${n}`, count: n });
    const r = buildResultReport({
      completedLevelIds: [win[0].id, win[1].id],
      mistakesMap: { a: m(1), b: m(5), c: m(3) },
      typingStats: { totalChars: 300, totalErrors: 100, totalTimeMs: 60_000, bestCpm: 0 },
    });
    expect(r.done).toBe(2);
    expect(r.cpm).toBe(300);
    expect(r.accuracy).toBe(75);
    expect(r.topMistakes.map((x) => x.count)).toEqual([5, 3]);
  });
});

describe("buildModuleStats", () => {
  it("точность модуля учитывает уровни с ошибками", () => {
    const stats = buildModuleStats(
      "windows",
      [win[0].id, win[1].id, win[2].id],
      { [win[0].id]: { combo: "Win + D", title: "Рабочий стол", count: 2 } }
    );
    expect(stats.done).toBe(3);
    expect(stats.total).toBe(win.length);
    expect(stats.accuracy).toBe(75);
    expect(stats.mistakes).toHaveLength(1);
  });
});
