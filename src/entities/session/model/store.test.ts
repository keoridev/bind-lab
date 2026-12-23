import { FIXCODE_DRAFTS_STORAGE_KEY } from "@/shared/config";
import { beforeEach, describe, expect, it } from "vitest";
import {
  LEVELS_BY_TOPIC,
  COURSE_TOPICS,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
  countMainCompleted,
} from "@/entities/level";
import {
  migrateTypingIndex,
  remapLegacyTypingIndex,
  sanitizePersistedSession,
  SESSION_STORAGE_KEY,
  useSessionStore,
} from "./store";

const typing = LEVELS_BY_TOPIC.typing;
const lastTyping = typing[typing.length - 1];

beforeEach(() => {
  localStorage.clear();
  useSessionStore.getState().resetAllProgress();
  useSessionStore.setState({ activeTopic: "typing" });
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
    expect(useSessionStore.getState().completedLevelIds).toEqual([
      typing[0].id,
    ]);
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

  it("копит время отдельно для каждой вкладки", () => {
    useSessionStore.getState().switchTopic("typing");
    useSessionStore.getState().ensureTimer();
    useSessionStore.getState().addElapsedMs(1000);
    useSessionStore.getState().switchTopic("notepad");
    useSessionStore.getState().ensureTimer();
    useSessionStore.getState().addElapsedMs(300);
    const { topicElapsedMs, elapsedMs } = useSessionStore.getState();
    expect(topicElapsedMs.typing).toBe(1000);
    expect(topicElapsedMs.notepad).toBe(300);
    expect(elapsedMs).toBe(1300);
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
    store.saveSpeedTestRecord("time-30", {
      wpm: 40,
      cpm: 200,
      cps: 3,
      accuracy: 98,
    });
    store.completeLevel(typing[0]);
    useSessionStore.getState().resetAllProgress();
    const state = useSessionStore.getState();

    expect(state.speedTestRecords).toEqual({});
    expect(state.completedLevelIds).toEqual([]);
  });

  it("стирает черновики «Почини код», оставляет в текущем разделе и обнуляет уровни", () => {
    localStorage.setItem(FIXCODE_DRAFTS_STORAGE_KEY, JSON.stringify({ fc_x: { html: "a", css: "b" } }));
    useSessionStore.setState({ activeTopic: "fixcode", topicIndices: { ...useSessionStore.getState().topicIndices, fixcode: 4 } });
    const epoch = useSessionStore.getState().progressEpoch;
    useSessionStore.getState().resetAllProgress();
    const state = useSessionStore.getState();

    expect(localStorage.getItem(FIXCODE_DRAFTS_STORAGE_KEY)).toBeNull();
    expect(state.activeTopic).toBe("fixcode");
    expect(state.topicIndices.fixcode).toBe(0);
    expect(state.progressEpoch).toBe(epoch + 1);
  });
});

describe("saveSpeedTestRecord", () => {
  it("сохраняет только улучшенный результат", () => {
    const store = useSessionStore.getState();
    expect(
      store.saveSpeedTestRecord("m", {
        wpm: 1,
        cpm: 100,
        cps: 1,
        accuracy: 90,
      }),
    ).toBe(true);
    expect(
      store.saveSpeedTestRecord("m", { wpm: 1, cpm: 90, cps: 1, accuracy: 90 }),
    ).toBe(false);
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

describe("remapLegacyTypingIndex (курс «Печать» стал длиннее)", () => {
  const idxOf = (id: string) => typing.findIndex((l) => l.id === id);

  it("переносит старую позицию на тот же урок по id", () => {
    // в старой версии индекс 12 — это typ_touch_home
    const result = remapLegacyTypingIndex({
      topicIndices: { typing: 12, notepad: 3 },
    }) as { topicIndices: { typing: number; notepad: number } };
    expect(result.topicIndices.typing).toBe(idxOf("typ_touch_home"));
    expect(result.topicIndices.notepad).toBe(3);
  });

  it("последний старый урок остаётся последним финальным экзаменом", () => {
    const result = remapLegacyTypingIndex({
      topicIndices: { typing: 18 },
    }) as { topicIndices: { typing: number } };
    expect(result.topicIndices.typing).toBe(idxOf("typ_exam_speed"));
  });

  it("не падает на мусоре и выходе за пределы", () => {
    expect(remapLegacyTypingIndex(null)).toBeNull();
    expect(remapLegacyTypingIndex({})).toEqual({});
    const r = remapLegacyTypingIndex({ topicIndices: { typing: 999 } }) as {
      topicIndices: { typing: number };
    };
    expect(r.topicIndices.typing).toBe(0);
  });

  it("пройденные старые уроки сохраняются, а новые остаются непройденными", () => {
    const result = sanitizePersistedSession({
      completedLevelIds: ["typ_touch_home", "typ_nav_del_tab", "removed_id"],
    });
    expect(result.completedLevelIds).toEqual([
      "typ_touch_home",
      "typ_nav_del_tab",
    ]);
    expect(result.completedLevelIds).not.toContain("typ_touch_left");
  });
});

describe("модуль «Почини код» и старые сохранения", () => {
  it("старый стор без темы fixcode получает индекс 0 и не теряет остальное", () => {
    const result = sanitizePersistedSession({
      activeTopic: "windows",
      topicIndices: { windows: 2, typing: 1 },
      completedLevelIds: ["typ_space"],
    });
    expect(result.topicIndices?.fixcode).toBe(0);
    expect(result.topicIndices?.windows).toBe(2);
    expect(result.completedLevelIds).toEqual(["typ_space"]);
  });

  it("индекс fixcode за пределами списка приводится к допустимому", () => {
    const max = LEVELS_BY_TOPIC.fixcode.length - 1;
    expect(
      sanitizePersistedSession({ topicIndices: { fixcode: 999 } }).topicIndices
        ?.fixcode,
    ).toBe(max);
    expect(
      sanitizePersistedSession({ topicIndices: { fixcode: -4 } }).topicIndices
        ?.fixcode,
    ).toBe(0);
  });

  it("активная тема fixcode допустима", () => {
    expect(
      sanitizePersistedSession({ activeTopic: "fixcode" }).activeTopic,
    ).toBe("fixcode");
  });

  it("прохождение уровня fixcode ведёт к следующему и считается в общем прогрессе", () => {
    const levels = LEVELS_BY_TOPIC.fixcode;
    useSessionStore.setState({ activeTopic: "fixcode" });
    useSessionStore.getState().completeLevel(levels[0]);
    const state = useSessionStore.getState();
    expect(state.completedLevelIds).toContain(levels[0].id);
    expect(state.topicIndices.fixcode).toBe(1);
  });

  it("fixcode вынесен из основного курса, но активная тема и прогресс сохраняются", () => {
    expect(TOPIC_ORDER).not.toContain("fixcode");
    const ids = LEVELS_BY_TOPIC.fixcode.map((l) => l.id);
    const clean = sanitizePersistedSession({
      activeTopic: "fixcode",
      completedLevelIds: [typing[0].id, ...ids],
    });
    expect(clean.activeTopic).toBe("fixcode");
    expect(clean.completedLevelIds).toHaveLength(ids.length + 1);
    // в счётчик основного курса лабораторные уровни не попадают
    expect(countMainCompleted(clean.completedLevelIds ?? [])).toBe(1);
    expect(TOTAL_ALL_LEVELS).toBe(
      COURSE_TOPICS.reduce((a, t) => a + LEVELS_BY_TOPIC[t].length, 0),
    );
  });

  it("labSection проверяется и по умолчанию равен fixcode", () => {
    expect(sanitizePersistedSession({}).labSection).toBe("fixcode");
    expect(sanitizePersistedSession({ labSection: "bogus" }).labSection).toBe(
      "fixcode",
    );
    expect(
      sanitizePersistedSession({ labSection: "languages" }).labSection,
    ).toBe("languages");
  });

  it("последний уровень лаборатории не открывает итоги и не уводит в курс", () => {
    const levels = LEVELS_BY_TOPIC.fixcode;
    const last = levels.length - 1;
    useSessionStore.setState({
      activeTopic: "fixcode",
      topicIndices: {
        ...useSessionStore.getState().topicIndices,
        fixcode: last,
      },
    });
    const result = useSessionStore.getState().completeLevel(levels[last]);
    const state = useSessionStore.getState();
    expect(result).toEqual({ allCompleted: false });
    expect(state.activeTopic).toBe("fixcode");
    expect(state.summaryVisible).toBe(false);
  });

  it("setLabSection переключает раздел", () => {
    useSessionStore.getState().setLabSection("languages");
    expect(useSessionStore.getState().labSection).toBe("languages");
  });
});

describe("migrateTypingIndex (v5 → v6: в «Печать» добавлены уроки закрепления)", () => {
  const idxOf = (id: string) => typing.findIndex((l) => l.id === id);

  it("версия 5: индекс переносится на тот же урок по id", () => {
    // в v5 индекс 22 — это typ_exam_top (перед ним теперь вставлен микс)
    const r = migrateTypingIndex({ topicIndices: { typing: 22 } }, 5) as {
      topicIndices: { typing: number };
    };
    expect(r.topicIndices.typing).toBe(idxOf("typ_exam_top"));
    expect(idxOf("typ_exam_top")).toBeGreaterThan(22);
  });

  it("версия 4 переносится по старому списку, версия 6 не трогается", () => {
    const r4 = migrateTypingIndex({ topicIndices: { typing: 3 } }, 4) as {
      topicIndices: { typing: number };
    };
    expect(r4.topicIndices.typing).toBe(idxOf("typ_exam_keys_1"));
    const same = { topicIndices: { typing: 7 } };
    expect(migrateTypingIndex(same, 6)).toBe(same);
  });

  it("новые уровни закрепления существуют и не пройдены у старых пользователей", () => {
    for (const id of [
      "typ_enter_caps",
      "typ_shift_mix",
      "typ_touch_mix_top",
      "typ_touch_mix_bottom",
      "typ_touch_enter_caps",
      "typ_touch_shift_mix",
    ]) {
      expect(idxOf(id), id).toBeGreaterThanOrEqual(0);
    }
    const clean = sanitizePersistedSession({
      completedLevelIds: ["typ_space", "typ_exam_top"],
    });
    expect(clean.completedLevelIds).toEqual(["typ_space", "typ_exam_top"]);
  });
});
