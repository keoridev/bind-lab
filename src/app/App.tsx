import { useEffect } from "react";
import { AppProviders } from "@/app/providers";
import { useSessionStore } from "@/entities/session";
import { useAuthStore } from "@/features/auth";
import { BootLoader } from "@/shared/ui";

export function App() {
  const initAuth = useAuthStore((s) => s.initAuth);
  const user = useAuthStore((s) => s.user);
  const syncNow = useAuthStore((s) => s.syncNow);
  const completedCount = useSessionStore((s) => s.completedLevelIds.length);
  const speedRecords = useSessionStore((s) => s.speedTestRecords);

  useEffect(() => {
    return initAuth();
  }, [initAuth]);

  // Автосохранение прогресса в Supabase при изменении пройденных уровней или рекордов
  useEffect(() => {
    if (!user) return;
    const timer = window.setTimeout(() => {
      void syncNow();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [user, completedCount, speedRecords, syncNow]);

  return (
    <>
      <BootLoader />
      <AppProviders />
    </>
  );
}
