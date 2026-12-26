import { useEffect } from "react";
import {
  mergeStudentProgress,
  type SessionState,
  toStudentProgress,
  useSessionStore,
} from "@/entities/session";
import { activeProfile, saveProfile } from "@/shared/lib";
import { loadStudent, saveStudent } from "../api/classApi";

const DEBOUNCE_MS = 4000;
/** Пройденный урок отправляем почти сразу: ребёнок может тут же закрыть вкладку. */
const LESSON_DELAY_MS = 300;
const RETRY_MS = 30_000;

const currentLevelMs = (s: SessionState) => toStudentProgress(s).current.ms;

let flush: (() => Promise<void>) | null = null;

/** Досылает прогресс перед сменой ученика. Дольше полутора секунд ребёнка не держим. */
export async function flushStudent(): Promise<void> {
  if (!flush) return;
  await Promise.race([flush(), new Promise((r) => window.setTimeout(r, 1500))]).catch(() => {});
}

/** Прогресс ученика класса: загрузить, сложить с тем, что на компьютере, и держать в базе свежим. */
export function useStudentSync(): void {
  useEffect(() => {
    const profile = activeProfile();
    const { classCode, studentId } = profile ?? {};
    if (!profile || !classCode || !studentId) return;

    let stopped = false;
    let loaded = false;
    let dirty = false;
    let reset = false;
    let urgent = false;
    let lastMinutes = 0;
    let timer: number | undefined;

    const schedule = (ms: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void run(), ms);
    };
    const run = async () => {
      if (stopped) return;
      try {
        if (!loaded) {
          const remote = await loadStudent(classCode, studentId);
          if (stopped || !remote) return; // ученика убрали из класса: занимается дальше без базы
          loaded = true;
          if (remote.name !== profile.name) saveProfile({ ...profile, name: remote.name });
          if (!reset) {
            useSessionStore.setState((s) => mergeStudentProgress(s, remote.progress));
          }
          dirty = true;
        }
        if (!dirty) return;
        dirty = false;
        urgent = false;
        const wasReset = reset;
        reset = false;
        try {
          await saveStudent(classCode, studentId, toStudentProgress(useSessionStore.getState()), wasReset);
        } catch (e) {
          dirty = true;
          reset ||= wasReset;
          throw e;
        }
      } catch {
        // нет сети: прогресс цел в браузере, попробуем позже
        if (!stopped) schedule(RETRY_MS);
      }
    };

    flush = run;
    void run();
    const unsubscribe = useSessionStore.subscribe((s, prev) => {
      const minutes = Math.floor(currentLevelMs(s) / 60_000);
      const minutePassed = minutes !== lastMinutes;
      lastMinutes = minutes;
      if (s.progressEpoch !== prev.progressEpoch) reset = true;
      if (
        s.completedLevelIds !== prev.completedLevelIds ||
        s.levelRecords !== prev.levelRecords ||
        s.speedTestRecords !== prev.speedTestRecords ||
        s.topicIndices !== prev.topicIndices ||
        s.activeTopic !== prev.activeTopic ||
        s.mistakesMap !== prev.mistakesMap ||
        s.gameStats !== prev.gameStats ||
        s.seenStickers !== prev.seenStickers ||
        s.secrets !== prev.secrets ||
        s.artbook !== prev.artbook ||
        minutePassed
      ) {
        dirty = true;
        if (s.completedLevelIds !== prev.completedLevelIds) urgent = true;
        schedule(urgent ? LESSON_DELAY_MS : DEBOUNCE_MS);
      }
    });
    const onHide = () => {
      if (document.visibilityState === "hidden") void run();
    };
    const onOnline = () => schedule(0);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      flush = null;
      window.clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("online", onOnline);
    };
  }, []);
}
