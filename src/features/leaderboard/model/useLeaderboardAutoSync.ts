import { useEffect } from "react";
import { useSessionStore } from "@/entities/session";
import { useAuthStore } from "@/features/auth";
import { pushOwnScores } from "../api/leaderboardApi";

const DEBOUNCE_MS = 4000;

/**
 * Держит свой счёт в рейтинге свежим: после пройденного уровня и при уходе со страницы.
 * Работает, только если пользователь вошёл и выбрал имя для рейтинга.
 */
export function useLeaderboardAutoSync(): void {
  const userId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    if (!userId) return;
    let timer: number | null = null;
    const push = () => {
      pushOwnScores(userId).catch(() => {
        /* нет сети или таблицы — попробуем в следующий раз */
      });
    };
    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(push, DEBOUNCE_MS);
    };
    const unsubscribe = useSessionStore.subscribe((state, prev) => {
      if (
        state.completedLevelIds !== prev.completedLevelIds ||
        state.levelRecords !== prev.levelRecords
      ) {
        schedule();
      }
    });
    const onHide = () => {
      if (document.visibilityState === "hidden") push();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onHide);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [userId]);
}
