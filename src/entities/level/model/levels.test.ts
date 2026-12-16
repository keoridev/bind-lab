import { describe, expect, it } from "vitest";
import { TopicLevelSchema } from "./schema";
import { LEVEL_STEPS } from "./levelSteps";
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

describe("сложность", () => {
  it("у каждого уровня есть difficulty", () => {
    for (const level of ALL_LEVELS) expect(level.difficulty, level.id).toBeDefined();
  });

  it("базовые уровни Блокнота идут подряд с начала модуля", () => {
    const notepad = LEVELS_BY_TOPIC.notepad;
    const beginner = notepad.filter((l) => l.difficulty === "beginner");
    expect(beginner.length).toBeGreaterThan(0);
    expect(notepad.slice(0, beginner.length)).toEqual(beginner);
  });
});

describe("задания по шагам", () => {
  it("у каждого уровня 1–5 шагов", () => {
    for (const level of ALL_LEVELS) {
      expect(LEVEL_STEPS[level.id], level.id).toBeDefined();
      expect(level.steps.length, level.id).toBeGreaterThanOrEqual(1);
      expect(level.steps.length, level.id).toBeLessThanOrEqual(5);
      for (const step of level.steps) expect(step.trim().length, level.id).toBeGreaterThan(3);
    }
  });
});
