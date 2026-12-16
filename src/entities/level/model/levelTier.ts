export type LevelTier = "beginner" | "confident" | "pro";

export const TIER_LABELS: Record<LevelTier, string> = {
  beginner: "Новичок",
  confident: "Уверенный",
  pro: "Профи",
};

/**
 * Ступень сложности: модуль делится на три равные части по порядку уровней.
 * Уровни внутри модуля идут от простого к сложному, так что порядок и есть сложность.
 */
export function getLevelTier(order: number, totalInTopic: number): LevelTier {
  const share = (order - 1) / Math.max(totalInTopic, 1);
  if (share < 1 / 3) return "beginner";
  if (share < 2 / 3) return "confident";
  return "pro";
}
