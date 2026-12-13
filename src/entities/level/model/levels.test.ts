import { describe, expect, it } from "vitest";
import { TopicLevelSchema } from "./schema";
import { ALL_LEVELS, LEVELS_BY_TOPIC, TOPIC_ORDER, TOTAL_ALL_LEVELS } from "./levels";

describe("уровни", () => {
  it("соответствуют схеме zod", () => {
    for (const level of ALL_LEVELS) {
      expect(() => TopicLevelSchema.parse(level), level.id).not.toThrow();
    }
  });

  it("id уникальны", () => {
    const ids = ALL_LEVELS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("в каждой теме порядок идёт подряд с 1", () => {
    for (const topic of TOPIC_ORDER) {
      const orders = LEVELS_BY_TOPIC[topic].map((l) => l.order);
      expect(orders).toEqual(orders.map((_, i) => i + 1));
    }
  });

  it("все темы непустые и сумма совпадает", () => {
    const sum = TOPIC_ORDER.reduce((acc, t) => acc + LEVELS_BY_TOPIC[t].length, 0);
    expect(sum).toBe(TOTAL_ALL_LEVELS);
    for (const t of TOPIC_ORDER) expect(LEVELS_BY_TOPIC[t].length).toBeGreaterThan(0);
  });
});
