import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { mergeStudentProgress, toStudentProgress } from "./mergeProgress";
import { useSessionStore } from "./store";

const [a, b] = LEVELS_BY_TOPIC.typing.map((l) => l.id);
const local = (patch: object) => ({ ...useSessionStore.getState(), ...patch });

describe("прогресс ученика из класса", () => {
  it("складывает пройденное и оставляет лучший рекорд", () => {
    const merged = mergeStudentProgress(
      local({ completedLevelIds: [a], levelRecords: { [a]: 5000 } }),
      { completedLevelIds: [b, "нет-такого"], levelRecords: { [a]: 4000, [b]: 7000 } }
    );
    expect(merged.completedLevelIds).toEqual([a, b]);
    expect(merged.levelRecords).toEqual({ [a]: 4000, [b]: 7000 });
    expect(merged.topicIndices).toBeUndefined();
  });

  it("на новом компьютере продолжает с того же урока", () => {
    const saved = toStudentProgress(
      local({ activeTopic: "mouse", completedLevelIds: [a], topicIndices: { ...local({}).topicIndices, mouse: 3 } })
    );
    expect(saved.current.levelId).toBe(LEVELS_BY_TOPIC.mouse[3].id);
    const merged = mergeStudentProgress(local({ completedLevelIds: [] }), saved);
    expect(merged.activeTopic).toBe("mouse");
    expect(merged.topicIndices?.mouse).toBe(3);
  });

  it("мусор из базы не портит прогресс", () => {
    const merged = mergeStudentProgress(local({ completedLevelIds: [a], maxCombo: 4 }), {
      completedLevelIds: "x",
      typingStats: null,
      maxCombo: "много",
      speedTestRecords: { q: null },
    });
    expect(merged.completedLevelIds).toEqual([a]);
    expect(merged.maxCombo).toBe(4);
  });
});

describe("время на уроке", () => {
  it("копится на непройденном уроке, а на пройденном не растёт", () => {
    const { resetAllProgress } = useSessionStore.getState();
    resetAllProgress();
    useSessionStore.setState({ activeTopic: "typing", timerRunning: true });
    useSessionStore.getState().addElapsedMs(1000);
    useSessionStore.getState().addElapsedMs(500);
    useSessionStore.getState().addElapsedMs(9000, false);
    expect(toStudentProgress(useSessionStore.getState()).current).toEqual({ levelId: a, mistakes: 0, ms: 1500 });
    useSessionStore.setState({ completedLevelIds: [a] });
    useSessionStore.getState().addElapsedMs(1000);
    expect(useSessionStore.getState().levelTimeMs[a]).toBe(1500);
    resetAllProgress();
    expect(useSessionStore.getState().levelTimeMs).toEqual({});
  });
});
