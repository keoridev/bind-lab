import { useEffect } from "react";
import { AppProviders } from "@/app/providers";
import { refreshLevelContent } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { useAuthStore } from "@/features/auth";
import { useLeaderboardAutoSync } from "@/features/leaderboard";
import { useStudentSync } from "@/features/profiles";
import { useRaceTopSync } from "@/features/word-duel";
import { useAppearance } from "@/shared/lib";
import { BootLoader } from "@/shared/ui";
import { FestiveLayer } from "@/widgets/festive-layer";

export function App() {
  const initAuth = useAuthStore((s) => s.initAuth);
  const user = useAuthStore((s) => s.user);
  const syncNow = useAuthStore((s) => s.syncNow);
  const completedCount = useSessionStore((s) => s.completedLevelIds.length);
  const speedRecords = useSessionStore((s) => s.speedTestRecords);
  const gameStats = useSessionStore((s) => s.gameStats);
  const artbook = useSessionStore((s) => s.artbook);
  const { palette, radius, font } = useAppearance();
  useLeaderboardAutoSync();
  useRaceTopSync();
  useStudentSync();

  useEffect(() => {
    return initAuth();
  }, [initAuth]);

  // Уровни из админки: кэш уже применён при загрузке, здесь — свежая версия из базы
  useEffect(() => {
    void refreshLevelContent();
  }, []);

  // Автосохранение в Supabase: пройденные уровни, рекорды и оформление
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void syncNow();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [user, completedCount, speedRecords, gameStats, artbook, palette, radius, font, syncNow]);

  return (
    <>
      <BootLoader />
      <AppProviders />
      <FestiveLayer />
    </>
  );
}
