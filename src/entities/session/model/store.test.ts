import { beforeEach, describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC, TOPIC_ORDER } from "@/entities/level";
import { trackLevels, trackScope, TRACKS } from "./tracks";
import {
  sanitizePersistedSession,
  SESSION_STORAGE_KEY,
  useSessionStore,
} from "./store";

const typing = LEVELS_BY_TOPIC.typing;
const lastTyping = typing[typing.length - 1];

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().resetAllProgress();
});

describe("completeLevel", () => {
  it("переходит к следующему уровню внутри темы и растит комбо", () => {
    const result = useSessionStore.getState().completeLevel(typing[0]);
    const state = useSessionStore.getState();

    expect(result).toEqual({ allCompleted: false });
    expect(state.topicIndices.typing).toBe(1);
    expect(state.completedLevelIds).toEqual([typing[0].id]);
    expect(state.combo).toBe(1);
    expect(state.maxCombo).toBe(1);
  });

  it("не дублирует уже пройденный уровень", () => {
    const store = useSessionStore.getState();
    store.completeLevel(typing[0]);
    store.goToLevel(0);
    store.completeLevel(typing[0]);
    expect(useSessionStore.getState().completedLevelIds).toEqual([typing[0].id]);
  });

  it("после последнего уровня темы переключает на следующую незавершённую тему", () => {
    useSessionStore.setState({
      completedLevelIds: typing.slice(0, -1).map((l) => l.id),
    });
    const store = useSessionStore.getState();
    store.goToLevel(typing.length - 1);
    const result = store.completeLevel(lastTyping);
    const state = useSessionStore.getState();

    expect(result.allCompleted).toBe(false);
    expect(result.nextTopic).toBe("notepad");
    expect(state.activeTopic).toBe("notepad");
    expect(state.topicIndices.notepad).toBe(0);
  });

  it("возвращает тему с пропущенным уровнем, а не следующую по порядку", () => {
    useSessionStore.setState({
      completedLevelIds: typing.slice(1).map((l) => l.id),
    });
    const store = useSessionStore.getState();
    store.goToLevel(typing.length - 1);
    const result = store.completeLevel(lastTyping);

    expect(result.nextTopic).toBe("typing");
    expect(useSessionStore.getState().topicIndices.typing).toBe(0);
  });

  it("показывает итоги, когда пройдены все уровни", () => {
    const allButLast = TOPIC_ORDER.flatMap((t) => LEVELS_BY_TOPIC[t])
      .slice(0, -1)
      .map((l) => l.id);
    const lastTopic = TOPIC_ORDER[TOPIC_ORDER.length - 1];
    const lastLevels = LEVELS_BY_TOPIC[lastTopic];

    useSessionStore.setState({
      completedLevelIds: allButLast,
      activeTopic: lastTopic,
      timerRunning: true,
    });
    useSessionStore.getState().goToLevel(lastLevels.length - 1);
    const result = useSessionStore
      .getState()
      .completeLevel(lastLevels[lastLevels.length - 1]);
    const state = useSessionStore.getState();

    expect(result.allCompleted).toBe(true);
    expect(state.summaryVisible).toBe(true);
    expect(state.timerRunning).toBe(false);
  });

  it("не увеличивает комбо, если на уровне была ошибка", () => {
    const store = useSessionStore.getState();
    store.completeLevel(typing[0]);
    store.registerMistake(typing[1]);
    useSessionStore.getState().completeLevel(typing[1]);
    expect(useSessionStore.getState().combo).toBe(0);
    expect(useSessionStore.getState().maxCombo).toBe(1);
  });
});

describe("таймер", () => {
  it("останавливается после прохождения уровня", () => {
    useSessionStore.getState().ensureTimer();
    expect(useSessionStore.getState().timerRunning).toBe(true);
    useSessionStore.getState().completeLevel(typing[0]);
    expect(useSessionStore.getState().timerRunning).toBe(false);
  });

  it("останавливается при смене уровня и темы", () => {
    const store = useSessionStore.getState();
    store.ensureTimer();
    store.goToLevel(2);
    expect(useSessionStore.getState().timerRunning).toBe(false);
    useSessionStore.getState().ensureTimer();
    useSessionStore.getState().switchTopic("browser");
    expect(useSessionStore.getState().timerRunning).toBe(false);
  });

  it("не считает время, пока стоит на паузе", () => {
    const store = useSessionStore.getState();
    store.ensureTimer();
    store.addElapsedMs(1000);
    store.stopTimer();
    useSessionStore.getState().addElapsedMs(5000);
    expect(useSessionStore.getState().elapsedMs).toBe(1000);
  });
});

describe("registerMistake", () => {
  it("копит ошибки по уровню и сбрасывает комбо", () => {
    const store = useSessionStore.getState();
    store.completeLevel(typing[0]);
    store.registerMistake(typing[1]);
    store.registerMistake(typing[1]);
    const state = useSessionStore.getState();

    expect(state.combo).toBe(0);
    expect(state.totalErrors).toBe(2);
    expect(state.mistakesMap[typing[1].id].count).toBe(2);
  });
});

describe("goToLevel", () => {
  it("игнорирует индексы за пределами темы", () => {
    const store = useSessionStore.getState();
    store.goToLevel(-1);
    store.goToLevel(typing.length);
    expect(useSessionStore.getState().topicIndices.typing).toBe(0);
  });
});

describe("виртуальные модификаторы", () => {
  it("meta синхронизирован с залипанием Win", () => {
    const store = useSessionStore.getState();
    store.toggleVirtualModifier("meta");
    expect(useSessionStore.getState().winStickyActive).toBe(true);
    useSessionStore.getState().clearVirtualModifiers();
    const state = useSessionStore.getState();
    expect(state.winStickyActive).toBe(false);
    expect(state.virtualModifiers.meta).toBe(false);
  });
});

describe("resetAllProgress", () => {
  it("сбрасывает и рекорды теста скорости", () => {
    const store = useSessionStore.getState();
    store.saveSpeedTestRecord("time-30", { wpm: 40, cpm: 200, cps: 3, accuracy: 98 });
    store.completeLevel(typing[0]);
    useSessionStore.getState().resetAllProgress();
    const state = useSessionStore.getState();

    expect(state.speedTestRecords).toEqual({});
    expect(state.completedLevelIds).toEqual([]);
  });
});

describe("saveSpeedTestRecord", () => {
  it("сохраняет только улучшенный результат", () => {
    const store = useSessionStore.getState();
    expect(store.saveSpeedTestRecord("m", { wpm: 1, cpm: 100, cps: 1, accuracy: 90 })).toBe(true);
    expect(store.saveSpeedTestRecord("m", { wpm: 1, cpm: 90, cps: 1, accuracy: 90 })).toBe(false);
    expect(useSessionStore.getState().speedTestRecords.m.cpm).toBe(100);
  });
});

describe("сохранение в localStorage", () => {
  it("не сохраняет флаг итогов, чтобы не застревать на экране результатов", () => {
    useSessionStore.setState({ summaryVisible: true, elapsedMs: 1234 });
    const saved = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? "{}");
    expect(saved.state.elapsedMs).toBe(1234);
    expect(saved.state).not.toHaveProperty("summaryVisible");
    expect(saved.version).toBeGreaterThan(0);
  });
});

describe("sanitizePersistedSession", () => {
  it("убирает неизвестные уровни и ограничивает индексы", () => {
    const result = sanitizePersistedSession({
      activeTopic: "unknown",
      topicIndices: { typing: 999, notepad: -5, windows: 1.5 },
      completedLevelIds: [typing[0].id, "deleted_level", typing[0].id],
      mistakesMap: {
        deleted_level: { combo: "x", title: "x", count: 1 },
        [typing[0].id]: { combo: "y", title: "y", count: 2 },
      },
      summaryVisible: true,
    });

    expect(result.activeTopic).toBe("typing");
    expect(result.topicIndices?.typing).toBe(typing.length - 1);
    expect(result.topicIndices?.notepad).toBe(0);
    expect(result.topicIndices?.windows).toBe(0);
    expect(result.topicIndices?.mouse).toBe(0);
    expect(result.completedLevelIds).toEqual([typing[0].id]);
    expect(Object.keys(result.mistakesMap ?? {})).toEqual([typing[0].id]);
    expect(result).not.toHaveProperty("summaryVisible");
  });

  it("переживает мусор вместо состояния", () => {
    expect(sanitizePersistedSession(null)).toEqual({});
    expect(sanitizePersistedSession("oops")).toEqual({});
  });
});

describe("сценарии и группа", () => {
  it("startScenario открывает первый модуль и задаёт порядок следующих", () => {
    const mouse = LEVELS_BY_TOPIC.mouse;
    useSessionStore.getState().startScenario(["mouse", "touchpad", "typing"], {
      exam: true,
    });
    let state = useSessionStore.getState();
    expect(state.activeTopic).toBe("mouse");
    expect(state.examMode).toBe(true);

    useSessionStore.setState({
      completedLevelIds: mouse.slice(0, -1).map((l) => l.id),
      topicIndices: { ...state.topicIndices, mouse: mouse.length - 1 },
    });
    const result = useSessionStore.getState().completeLevel(mouse[mouse.length - 1]);
    state = useSessionStore.getState();
    expect(result.nextTopic).toBe("touchpad");
    expect(state.activeTopic).toBe("touchpad");
  });

  it("setGroup и setStudentName очищают ввод", () => {
    const store = useSessionStore.getState();
    store.setGroup("FE-24");
    store.setStudentName("  Аня   П. ");
    expect(useSessionStore.getState().groupCode).toBe("FE-24");
    expect(useSessionStore.getState().studentName).toBe("Аня П.");
    store.setGroup("плохой код!");
    expect(useSessionStore.getState().groupCode).toBeNull();
  });

  it("sanitizePersistedSession чинит мусор в группе и сценарии", () => {
    const clean = sanitizePersistedSession({
      groupCode: "<x>",
      studentName: 5,
      scenario: ["mouse", "nope"],
    });
    expect(clean.groupCode).toBeNull();
    expect(clean.studentName).toBe("");
    expect(clean.scenario).toEqual(["mouse"]);
  });
});

describe("онбординг и трек", () => {
  it("startScenario запоминает трек и отмечает онбординг пройденным", () => {
    useSessionStore.getState().startScenario(["mouse", "typing"], { trackId: "from-scratch" });
    const s = useSessionStore.getState();
    expect(s.trackId).toBe("from-scratch");
    expect(s.onboardingSkipped).toBe(true);
    expect(s.activeTopic).toBe("mouse");
  });

  it("skipOnboarding снимает трек и порядок модулей", () => {
    useSessionStore.getState().startScenario(["mouse"], { trackId: "speed-up" });
    useSessionStore.getState().skipOnboarding();
    const s = useSessionStore.getState();
    expect(s.trackId).toBeNull();
    expect(s.scenario).toEqual([]);
    expect(s.onboardingSkipped).toBe(true);
  });

  it("сброс прогресса возвращает онбординг", () => {
    useSessionStore.getState().skipOnboarding();
    useSessionStore.getState().resetAllProgress();
    expect(useSessionStore.getState().onboardingSkipped).toBe(false);
  });

  it("sanitizePersistedSession отбрасывает неизвестный трек", () => {
    expect(sanitizePersistedSession({ trackId: "hack" }).trackId).toBeNull();
    expect(sanitizePersistedSession({ trackId: "check" }).trackId).toBe("check");
  });
});

describe("завершение трека «С нуля за ПК»", () => {
  const scratch = TRACKS["from-scratch"];

  const finishAllBut = (last: (typeof typing)[number]) => {
    const ids = trackScope(scratch).map((l) => l.id).filter((id) => id !== last.id);
    useSessionStore.getState().startScenario(scratch.topics, { trackId: "from-scratch" });
    useSessionStore.setState({ completedLevelIds: ids });
  };

  it("последний beginner-уровень Блокнота завершает трек", () => {
    const beginner = trackLevels(scratch, "notepad");
    const last = beginner[beginner.length - 1];
    finishAllBut(last);
    useSessionStore.setState({
      activeTopic: "notepad",
      topicIndices: {
        ...useSessionStore.getState().topicIndices,
        notepad: LEVELS_BY_TOPIC.notepad.indexOf(last),
      },
    });
    const result = useSessionStore.getState().completeLevel(last);
    expect(result.trackCompleted).toBe(true);
    // на следующий (не beginner) уровень не переходим
    expect(useSessionStore.getState().topicIndices.notepad).toBe(
      LEVELS_BY_TOPIC.notepad.indexOf(last)
    );
  });

  it("после mouse трек ведёт в следующий модуль, а не в весь Блокнот", () => {
    const mouse = LEVELS_BY_TOPIC.mouse;
    useSessionStore.getState().startScenario(scratch.topics, { trackId: "from-scratch" });
    useSessionStore.setState({ completedLevelIds: mouse.slice(0, -1).map((l) => l.id) });
    useSessionStore.setState((s) => ({
      topicIndices: { ...s.topicIndices, mouse: mouse.length - 1 },
    }));
    const result = useSessionStore.getState().completeLevel(mouse[mouse.length - 1]);
    expect(result.trackCompleted).toBeUndefined();
    expect(result.nextTopic).toBe("touchpad");
  });

  it("внутри Блокнота после beginner-уровня идёт следующий beginner", () => {
    const beginner = trackLevels(scratch, "notepad");
    useSessionStore.getState().startScenario(["notepad"], { trackId: "from-scratch" });
    useSessionStore.getState().completeLevel(beginner[0]);
    expect(useSessionStore.getState().topicIndices.notepad).toBe(1);
  });

  it("continueFullModule снимает потолок и открывает первый непройденный уровень", () => {
    const beginner = trackLevels(scratch, "notepad");
    useSessionStore.getState().startScenario(scratch.topics, { trackId: "from-scratch" });
    useSessionStore.setState({ completedLevelIds: beginner.map((l) => l.id) });
    useSessionStore.getState().continueFullModule("notepad");
    const s = useSessionStore.getState();
    expect(s.trackId).toBeNull();
    expect(s.activeTopic).toBe("notepad");
    expect(s.topicIndices.notepad).toBe(beginner.length);
  });
});
