import { describe, expect, it } from "vitest";
import { FIXCODE_TASKS } from "./tasks";
import { targetCode } from "./target";

describe("сцена «как должно выглядеть»", () => {
  it("есть у каждой задачи и отличается от стартового кода", () => {
    for (const task of Object.values(FIXCODE_TASKS)) {
      const target = targetCode(task);
      expect(target, task.levelId).not.toBeNull();
      expect(target, task.levelId).not.toEqual(task.starter);
    }
  });
});
