import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { FIXCODE_SOLUTIONS } from "./solutions";
import { FIXCODE_TASKS } from "./tasks";
import { FixCodeTaskSchema } from "./types";

describe("задачи «Почини код»", () => {
  it("у каждого уровня темы есть задача и наоборот", () => {
    const levelIds = LEVELS_BY_TOPIC.fixcode.map((l) => l.id);
    expect(Object.keys(FIXCODE_TASKS).sort()).toEqual([...levelIds].sort());
  });

  it("все задачи проходят схему zod", () => {
    for (const task of Object.values(FIXCODE_TASKS)) {
      expect(() => FixCodeTaskSchema.parse(task), task.levelId).not.toThrow();
    }
  });

  it("правится хотя бы одна вкладка", () => {
    for (const task of Object.values(FIXCODE_TASKS)) {
      expect(task.editable.html || task.editable.css, task.levelId).toBe(true);
    }
  });

  it("у каждой задачи есть решение, и оно меняет код", () => {
    for (const task of Object.values(FIXCODE_TASKS)) {
      const solutions = FIXCODE_SOLUTIONS[task.levelId];
      expect(solutions?.length, task.levelId).toBeGreaterThan(0);
      for (const solve of solutions) {
        const fixed = solve(task.starter);
        expect(fixed, task.levelId).not.toEqual(task.starter);
        // правится только то, что разрешено
        if (!task.editable.html) expect(fixed.html).toBe(task.starter.html);
        if (!task.editable.css) expect(fixed.css).toBe(task.starter.css);
      }
    }
  });

  it("уровни собраны в этапы подряд, 8–10 задач", () => {
    const levels = LEVELS_BY_TOPIC.fixcode;
    expect(levels.length).toBeGreaterThanOrEqual(8);
    expect(levels.length).toBeLessThanOrEqual(10);
    const stages = levels.map((l) => l.stageLabel);
    expect(stages).toEqual([...stages].sort());
  });
});
