import { useMemo } from "react";
import { computeStickers, type Sticker, useSessionStore } from "@/entities/session";

/** Все наклейки с прогрессом. Пересчитываются, только когда меняется то, за что их дают. */
export function useStickers(): Sticker[] {
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const activityDates = useSessionStore((s) => s.activityDates);
  const maxCombo = useSessionStore((s) => s.maxCombo);
  const mistakesMap = useSessionStore((s) => s.mistakesMap);
  const typingStats = useSessionStore((s) => s.typingStats);
  const speedTestRecords = useSessionStore((s) => s.speedTestRecords);
  const gameStats = useSessionStore((s) => s.gameStats);
  const seenStickers = useSessionStore((s) => s.seenStickers);
  const levelRecords = useSessionStore((s) => s.levelRecords);
  const secrets = useSessionStore((s) => s.secrets);
  const artbook = useSessionStore((s) => s.artbook);
  return useMemo(
    () =>
      computeStickers({
        completedLevelIds,
        activityDates,
        maxCombo,
        mistakesMap,
        typingStats,
        speedTestRecords,
        gameStats,
        seenStickers,
        levelRecords,
        secrets,
        artbook,
      }),
    [completedLevelIds, activityDates, maxCombo, mistakesMap, typingStats, speedTestRecords, gameStats, seenStickers, levelRecords, secrets, artbook]
  );
}
