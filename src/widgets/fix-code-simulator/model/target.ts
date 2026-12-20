import { FIXCODE_SOLUTIONS } from "./solutions";
import { getAdminSolution } from "./taskSource";
import type { CodeState, FixCodeTask } from "./types";

/**
 * Код «как должно выглядеть» — первое эталонное решение, применённое к стартовому коду.
 * Ученику показываем только картинку (сцену), сам код решения не раскрываем.
 */
export function targetCode(task: FixCodeTask): CodeState | null {
  const admin = getAdminSolution(task.levelId);
  if (admin) return admin;
  const patch = FIXCODE_SOLUTIONS[task.levelId]?.[0];
  if (!patch) return null;
  try {
    return patch(task.starter);
  } catch {
    return null;
  }
}
