import type { Difficulty } from "./schema";

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: "Новичок",
  intermediate: "Уверенный",
  advanced: "Профи",
};

const RANK: Record<Difficulty, number> = { beginner: 0, intermediate: 1, advanced: 2 };

/** Подходит ли уровень под потолок сложности трека. */
export function isWithinDifficulty(level: Difficulty, max: Difficulty): boolean {
  return RANK[level] <= RANK[max];
}

/**
 * Сложность по умолчанию: модуль делится на три равные части по порядку уровней.
 * Явное поле `difficulty` в данных уровня важнее.
 */
export function deriveDifficulty(order: number, totalInTopic: number): Difficulty {
  const share = (order - 1) / Math.max(totalInTopic, 1);
  if (share < 1 / 3) return "beginner";
  if (share < 2 / 3) return "intermediate";
  return "advanced";
}
