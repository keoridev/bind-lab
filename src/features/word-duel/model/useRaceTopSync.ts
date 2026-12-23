import { useEffect } from "react";
import { create } from "zustand";
import { isCurrentUserAdmin } from "@/entities/level";
import { useAuthStore } from "@/features/auth";
import { pushRace } from "../api/raceTopApi";
import { pendingRaces, useRaceHistory } from "./raceHistory";

const DEBOUNCE_MS = 3000;

/** guest — не вошли; student — вошли, но не учитель; error — база не приняла результаты. */
export type RaceTopStatus = "guest" | "checking" | "student" | "ready" | "error";

export const useRaceTopStatus = create<{ status: RaceTopStatus }>()(() => ({
  status: "guest",
}));

/**
 * Отправляет проведённые гонки в общий топ, если вошёл учитель.
 * Нет сети или входа — гонки ждут в браузере и уходят в следующий раз.
 */
export function useRaceTopSync(): void {
  const userId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    const setStatus = (status: RaceTopStatus) => useRaceTopStatus.setState({ status });
    if (!userId) {
      setStatus("guest");
      return;
    }
    let stopped = false;
    let teacher = false;
    let busy = false;
    let timer: number | undefined;

    const push = async () => {
      if (!teacher || busy || stopped) return;
      busy = true;
      try {
        for (const race of pendingRaces(useRaceHistory.getState().races, Date.now())) {
          await pushRace(race);
          useRaceHistory.getState().markSynced(race);
        }
        if (!stopped) setStatus("ready");
      } catch {
        if (!stopped) setStatus("error");
      } finally {
        busy = false;
      }
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void push(), DEBOUNCE_MS);
    };

    setStatus("checking");
    void isCurrentUserAdmin(userId).then((admin) => {
      if (stopped) return;
      teacher = admin;
      setStatus(admin ? "ready" : "student");
      if (admin) void push();
    });

    const unsubscribe = useRaceHistory.subscribe((state) => {
      if (pendingRaces(state.races, Date.now()).length > 0) schedule();
    });
    const onHide = () => {
      if (document.visibilityState === "hidden") void push();
    };
    window.addEventListener("online", schedule);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      unsubscribe();
      window.removeEventListener("online", schedule);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [userId]);
}
