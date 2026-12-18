import { describe, expect, it } from "vitest";
import {
  MAX_KEY_STAT_ENTRIES,
  mergeKeyStats,
  rankWeakKeys,
  sanitizeKeyStats,
} from "./keyStats";
import { sanitizePersistedSession } from "./store";

describe("keyStats", () => {
  it("копит попадания и промахи отдельно по раскладкам, пробел не считает", () => {
    let s = mergeKeyStats({}, "RU", { ы: { hits: 3, misses: 1 }, " ": { hits: 9, misses: 0 } });
    s = mergeKeyStats(s, "RU", { ы: { hits: 1, misses: 2 } });
    s = mergeKeyStats(s, "EN", { s: { hits: 5, misses: 0 } });
    expect(s["RU:ы"]).toEqual({ hits: 4, misses: 3 });
    expect(s["EN:s"]).toEqual({ hits: 5, misses: 0 });
    expect(s["RU: "]).toBeUndefined();
  });

  it("слабые: нужен минимум попыток и промахов, сортировка по доле промахов", () => {
    const stats = {
      "RU:а": { hits: 50, misses: 1 },
      "RU:ы": { hits: 2, misses: 4 },
      "RU:ж": { hits: 6, misses: 4 },
      "RU:щ": { hits: 1, misses: 1 },
      "EN:q": { hits: 0, misses: 9 },
    };
    expect(rankWeakKeys(stats, "RU").map((w) => w.ch)).toEqual(["ы", "ж"]);
    expect(rankWeakKeys(stats, "EN").map((w) => w.ch)).toEqual(["q"]);
    expect(rankWeakKeys({}, "RU")).toEqual([]);
  });

  it("sanitize отбрасывает мусор и сохраняет хорошие записи", () => {
    const clean = sanitizeKeyStats({
      "RU:а": { hits: 1, misses: 0 },
      "XX:а": { hits: 1, misses: 0 },
      "RU:аб": { hits: 1, misses: 0 },
      "EN:b": { hits: -3, misses: 0 },
      "EN:c": "junk",
      "RU:\n": { hits: 2, misses: 2 },
    });
    expect(Object.keys(clean).sort()).toEqual(["RU:\n", "RU:а"]);
    expect(sanitizeKeyStats(null)).toEqual({});
    expect(sanitizeKeyStats([1, 2])).toEqual({});
  });

  it("число записей ограничено, остаются самые частые", () => {
    const many: Record<string, { hits: number; misses: number }> = {};
    for (let i = 0; i < MAX_KEY_STAT_ENTRIES + 50; i++) {
      many[`EN:${String.fromCharCode(0x4e00 + i)}`] = { hits: i, misses: 0 };
    }
    const clean = sanitizeKeyStats(many);
    expect(Object.keys(clean)).toHaveLength(MAX_KEY_STAT_ENTRIES);
    expect(clean[`EN:${String.fromCharCode(0x4e00)}`]).toBeUndefined();
  });

  it("старый сейв без keyStats получает пустую статистику", () => {
    expect(sanitizePersistedSession({ activeTopic: "typing" }).keyStats).toEqual({});
    expect(
      sanitizePersistedSession({ keyStats: { "RU:а": { hits: 2, misses: 1 } } }).keyStats
    ).toEqual({ "RU:а": { hits: 2, misses: 1 } });
  });
});
