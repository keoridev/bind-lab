import { z } from "zod";
import { getFixcodeOverride } from "@/entities/level";
import { FIXCODE_TASKS } from "./tasks";
import { FixCodeTaskSchema, type CodeState, type FixCodeTask } from "./types";

/** Задача «Почини код» в том виде, как её хранит админка: плюс эталонное решение для образца. */
export const AdminFixCodeSchema = FixCodeTaskSchema.omit({ levelId: true }).extend({
  solution: z.object({ html: z.string(), css: z.string() }),
});
export type AdminFixCode = z.infer<typeof AdminFixCodeSchema>;

function adminTask(levelId: string): AdminFixCode | null {
  const raw = getFixcodeOverride(levelId);
  if (!raw) return null;
  const parsed = AdminFixCodeSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Задача уровня: правка из админки, иначе встроенная. */
export function getFixCodeTask(levelId: string): FixCodeTask | undefined {
  const admin = adminTask(levelId);
  if (admin) {
    const { solution: _solution, ...task } = admin;
    void _solution;
    return { ...task, levelId };
  }
  return FIXCODE_TASKS[levelId];
}

/** Решение из админки (для образца «как должно выглядеть»). */
export function getAdminSolution(levelId: string): CodeState | null {
  return adminTask(levelId)?.solution ?? null;
}
