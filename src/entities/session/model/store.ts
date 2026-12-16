import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  LEVELS_BY_TOPIC,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
  type TopicKey,
  type TopicLevel,
} from "@/entities/level";
import { soundSynth } from "@/shared/lib";
import { isTrackFinished, TRACK_IDS, TRACKS, trackLevels, type TrackId } from "./tracks";
import { sanitizeGroupCode, sanitizeStudentName } from "./launchParams";

/** Режим модуля «Печать»: цель пользователя */
export type TypingView = "blind" | "layout" | "keyinfo";
const TYPING_VIEWS: TypingView[] = ["blind", "layout", "keyinfo"];

export type VirtualModifierKey = "ctrl" | "shift" | "alt" | "meta";

export type VirtualModifiers = Record<VirtualModifierKey, boolean>;

export interface MistakeEntry {
  combo: string;
  title: string;
  count: number;
}

export interface TypingStats {
  totalChars: number;
  totalErrors: number;
  totalTimeMs: number;
  bestCpm: number;
}

export interface SpeedTestRecord {
  wpm: number;
  cpm: number;
  cps: number;
  accuracy: number;
}

export interface SessionState {
  activeTopic: TopicKey;
  topicIndices: Record<TopicKey, number>;
  completedLevelIds: string[];
  elapsedMs: number;
  timerRunning: boolean;
  combo: number;
  maxCombo: number;
  totalErrors: number;
  levelHadMistake: boolean;
  mistakesMap: Record<string, MistakeEntry>;
  typingStats: TypingStats;
  speedTestRecords: Record<string, SpeedTestRecord>;
  examMode: boolean;
  soundEnabled: boolean;
  /** Код группы из ссылки ментора (`?group=FE-24`) */
  groupCode: string | null;
  studentName: string;
  /** Порядок модулей выбранного сценария: идём по нему, затем по общему порядку */
  scenario: TopicKey[];
  trackId: TrackId | null;
  typingView: TypingView;
  /** Ученик сам закрыл выбор пути: на /sandbox его больше не возвращаем */
  onboardingSkipped: boolean;
  /** Разовая просьба открыть модуль «Печать» сразу в тесте скорости (не сохраняется) */
  launchTypingMode: "speed-test" | null;
  winStickyActive: boolean;
  virtualModifiers: VirtualModifiers;
  isFullscreenLocked: boolean;
  summaryVisible: boolean;

  switchTopic: (topic: TopicKey) => void;
  goToLevel: (index: number) => void;
  ensureTimer: () => void;
  stopTimer: () => void;
  addElapsedMs: (deltaMs: number) => void;
  completeLevel: (level: TopicLevel) => {
    allCompleted: boolean;
    nextTopic?: TopicKey;
    /** Пройден весь объём трека с потолком сложности: показать экран завершения */
    trackCompleted?: boolean;
  };
  /** После завершения трека: снять потолок и перейти к первому непройденному уровню модуля */
  continueFullModule: (topic: TopicKey) => void;
  registerMistake: (level: TopicLevel) => void;
  recordTypingResult: (chars: number, errors: number, timeMs: number) => void;
  saveSpeedTestRecord: (modeKey: string, record: SpeedTestRecord) => boolean;
  toggleExamMode: () => void;
  setExamMode: (val: boolean) => void;
  setGroup: (code: string | null) => void;
  setStudentName: (name: string) => void;
  startScenario: (
    topics: TopicKey[],
    options?: { exam?: boolean; typingMode?: "speed-test"; trackId?: TrackId }
  ) => void;
  skipOnboarding: () => void;
  setTypingView: (view: TypingView) => void;
  toggleSound: () => void;
  toggleWinSticky: () => void;
  setWinSticky: (val: boolean) => void;
  toggleVirtualModifier: (mod: VirtualModifierKey) => void;
  clearVirtualModifiers: () => void;
  setFullscreenLocked: (val: boolean) => void;
  resetAllProgress: () => void;
}

const INITIAL_VIRTUAL_MODIFIERS: VirtualModifiers = {
  ctrl: false,
  shift: false,
  alt: false,
  meta: false,
};

const INITIAL_TYPING_STATS: TypingStats = {
  totalChars: 0,
  totalErrors: 0,
  totalTimeMs: 0,
  bestCpm: 0,
};

const INITIAL_TOPIC_INDICES: Record<TopicKey, number> = {
  typing: 0,
  notepad: 0,
  windows: 0,
  browser: 0,
  mouse: 0,
  touchpad: 0,
};

/** Ключ localStorage, под которым хранится прогресс. */
export const SESSION_STORAGE_KEY = "bindlab-progress-v3";
/** Версия формы сохранённого состояния; повышать при изменении структуры. */
export const SESSION_STORAGE_VERSION = 4;

const KNOWN_LEVEL_IDS = new Set(
  TOPIC_ORDER.flatMap((t) => LEVELS_BY_TOPIC[t].map((l) => l.id))
);

export type PersistedSession = Partial<
  Pick<
    SessionState,
    | "activeTopic"
    | "topicIndices"
    | "completedLevelIds"
    | "elapsedMs"
    | "combo"
    | "maxCombo"
    | "totalErrors"
    | "mistakesMap"
    | "typingStats"
    | "speedTestRecords"
    | "examMode"
    | "soundEnabled"
    | "groupCode"
    | "studentName"
    | "scenario"
    | "trackId"
    | "typingView"
    | "onboardingSkipped"
  >
>;

/**
 * Приводит сохранённое состояние к актуальному набору уровней:
 * убирает id удалённых уровней и индексы, вышедшие за пределы темы.
 */
export function sanitizePersistedSession(raw: unknown): PersistedSession {
  if (!raw || typeof raw !== "object") return {};
  const state = {
    ...(raw as PersistedSession & { summaryVisible?: unknown }),
  };
  delete state.summaryVisible;

  if (!state.activeTopic || !TOPIC_ORDER.includes(state.activeTopic)) {
    state.activeTopic = "typing";
  }

  const indices = { ...INITIAL_TOPIC_INDICES };
  for (const topic of TOPIC_ORDER) {
    const value = state.topicIndices?.[topic];
    const max = LEVELS_BY_TOPIC[topic].length - 1;
    indices[topic] =
      typeof value === "number" && Number.isInteger(value)
        ? Math.min(Math.max(value, 0), max)
        : 0;
  }
  state.topicIndices = indices;

  state.groupCode = sanitizeGroupCode(state.groupCode);
  state.studentName = sanitizeStudentName(state.studentName);
  state.trackId = TRACK_IDS.includes(state.trackId as TrackId)
    ? (state.trackId as TrackId)
    : null;
  state.onboardingSkipped = state.onboardingSkipped === true;
  state.typingView = TYPING_VIEWS.includes(state.typingView as TypingView)
    ? (state.typingView as TypingView)
    : "blind";
  state.scenario = Array.isArray(state.scenario)
    ? state.scenario.filter((t) => TOPIC_ORDER.includes(t))
    : [];

  state.completedLevelIds = Array.isArray(state.completedLevelIds)
    ? [...new Set(state.completedLevelIds.filter((id) => KNOWN_LEVEL_IDS.has(id)))]
    : [];

  if (state.mistakesMap && typeof state.mistakesMap === "object") {
    state.mistakesMap = Object.fromEntries(
      Object.entries(state.mistakesMap).filter(([id]) =>
        KNOWN_LEVEL_IDS.has(id)
      )
    );
  }

  return state;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      activeTopic: "typing",
      topicIndices: { ...INITIAL_TOPIC_INDICES },
      completedLevelIds: [],
      elapsedMs: 0,
      timerRunning: false,
      combo: 0,
      maxCombo: 0,
      totalErrors: 0,
      levelHadMistake: false,
      mistakesMap: {},
      typingStats: { ...INITIAL_TYPING_STATS },
      speedTestRecords: {},
      examMode: false,
      soundEnabled: true,
      groupCode: null,
      studentName: "",
      scenario: [],
      trackId: null,
      typingView: "blind",
      onboardingSkipped: false,
      launchTypingMode: null,
      winStickyActive: false,
      virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
      isFullscreenLocked: false,
      summaryVisible: false,

      switchTopic: (topic) => {
        set({
          activeTopic: topic,
          launchTypingMode: null,
          timerRunning: false,
          levelHadMistake: false,
          winStickyActive: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          summaryVisible: false,
        });
      },

      goToLevel: (index) => {
        const { activeTopic, topicIndices } = get();
        const max = LEVELS_BY_TOPIC[activeTopic].length;
        if (index < 0 || index >= max) return;
        set({
          topicIndices: { ...topicIndices, [activeTopic]: index },
          launchTypingMode: null,
          timerRunning: false,
          levelHadMistake: false,
          winStickyActive: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          summaryVisible: false,
        });
      },

      ensureTimer: () => {
        if (!get().timerRunning && !get().summaryVisible) {
          set({ timerRunning: true });
        }
      },

      stopTimer: () => set({ timerRunning: false }),

      addElapsedMs: (deltaMs) => {
        if (!get().timerRunning || get().summaryVisible) return;
        set((s) => ({ elapsedMs: s.elapsedMs + deltaMs }));
      },

      completeLevel: (level) => {
        const {
          activeTopic,
          topicIndices,
          completedLevelIds,
          combo,
          maxCombo,
          levelHadMistake,
        } = get();

        const nextCompleted = completedLevelIds.includes(level.id)
          ? completedLevelIds
          : [...completedLevelIds, level.id];

        const nextCombo = levelHadMistake ? combo : combo + 1;
        const nextMaxCombo = Math.max(maxCombo, nextCombo);

        soundSynth.playSuccess();

        const topicLevels = LEVELS_BY_TOPIC[activeTopic];
        const curIdx = topicIndices[activeTopic];

        // Трек с потолком сложности (например, «С нуля за ПК»): идём только по его уровням
        const trackId = get().trackId;
        const track = trackId ? TRACKS[trackId] : null;
        if (track?.limits && track.topics.includes(activeTopic)) {
          const scope = trackLevels(track, activeTopic);
          if (scope.some((l) => l.id === level.id)) {
            const progress = {
              completedLevelIds: nextCompleted,
              combo: nextCombo,
              maxCombo: nextMaxCombo,
              levelHadMistake: false,
              winStickyActive: false,
              timerRunning: false,
            };
            if (isTrackFinished(track, nextCompleted)) {
              set(progress);
              return { allCompleted: false, trackCompleted: true };
            }
            const lastScopedIdx = topicLevels.indexOf(scope[scope.length - 1]);
            const scopeDone = scope.every((l) => nextCompleted.includes(l.id));
            if (scopeDone && curIdx >= lastScopedIdx) {
              const next = track.topics.find((t) =>
                trackLevels(track, t).some((l) => !nextCompleted.includes(l.id))
              );
              if (next) {
                const nextLevel = trackLevels(track, next).find(
                  (l) => !nextCompleted.includes(l.id)
                );
                const nextIdx = nextLevel
                  ? LEVELS_BY_TOPIC[next].indexOf(nextLevel)
                  : 0;
                set({
                  ...progress,
                  activeTopic: next,
                  topicIndices: { ...topicIndices, [next]: Math.max(nextIdx, 0) },
                });
                return { allCompleted: false, nextTopic: next };
              }
            }
          }
        }

        if (curIdx < topicLevels.length - 1) {
          set({
            completedLevelIds: nextCompleted,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            levelHadMistake: false,
            winStickyActive: false,
            timerRunning: false,
            topicIndices: { ...topicIndices, [activeTopic]: curIdx + 1 },
          });
          return { allCompleted: false };
        }

        if (nextCompleted.length >= TOTAL_ALL_LEVELS) {
          set({
            completedLevelIds: nextCompleted,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            timerRunning: false,
            summaryVisible: true,
          });
          return { allCompleted: true };
        }

        const nextTopic = [...get().scenario, ...TOPIC_ORDER].find((t) =>
          LEVELS_BY_TOPIC[t].some((l) => !nextCompleted.includes(l.id))
        );

        if (nextTopic) {
          const nextIdx = LEVELS_BY_TOPIC[nextTopic].findIndex(
            (l) => !nextCompleted.includes(l.id)
          );
          set({
            completedLevelIds: nextCompleted,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            levelHadMistake: false,
            winStickyActive: false,
            timerRunning: false,
            activeTopic: nextTopic,
            topicIndices: {
              ...topicIndices,
              [nextTopic]: nextIdx >= 0 ? nextIdx : 0,
            },
          });
          return { allCompleted: false, nextTopic };
        }

        set({
          completedLevelIds: nextCompleted,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          timerRunning: false,
          summaryVisible: true,
        });
        return { allCompleted: true };
      },

      registerMistake: (level) => {
        soundSynth.playError();
        set((state) => {
          const prev = state.mistakesMap[level.id];
          return {
            levelHadMistake: true,
            combo: 0,
            totalErrors: state.totalErrors + 1,
            mistakesMap: {
              ...state.mistakesMap,
              [level.id]: {
                combo: level.comboLabel,
                title: level.title,
                count: prev ? prev.count + 1 : 1,
              },
            },
          };
        });
      },

      recordTypingResult: (chars, errors, timeMs) => {
        set((state) => {
          const safeTime = Math.max(500, timeMs);
          const cpm = Math.round((chars / (safeTime / 1000)) * 60);
          return {
            typingStats: {
              totalChars: state.typingStats.totalChars + chars,
              totalErrors: state.typingStats.totalErrors + errors,
              totalTimeMs: state.typingStats.totalTimeMs + safeTime,
              bestCpm: Math.max(state.typingStats.bestCpm, cpm),
            },
          };
        });
      },

      saveSpeedTestRecord: (modeKey, record) => {
        const prev = get().speedTestRecords[modeKey];
        const isNewRecord = !prev || record.cpm > prev.cpm;
        if (isNewRecord) {
          set((state) => ({
            speedTestRecords: {
              ...state.speedTestRecords,
              [modeKey]: record,
            },
          }));
        }
        return isNewRecord;
      },

      toggleExamMode: () => {
        set((s) => ({ examMode: !s.examMode }));
      },

      setExamMode: (val) => set({ examMode: val }),

      continueFullModule: (topic) => {
        const { topicIndices, completedLevelIds } = get();
        const idx = LEVELS_BY_TOPIC[topic].findIndex(
          (l) => !completedLevelIds.includes(l.id)
        );
        set({
          trackId: null,
          scenario: [],
          activeTopic: topic,
          topicIndices: { ...topicIndices, [topic]: idx >= 0 ? idx : 0 },
          timerRunning: false,
          levelHadMistake: false,
          summaryVisible: false,
        });
      },

      setTypingView: (view) => set({ typingView: view }),

      skipOnboarding: () => set({ onboardingSkipped: true, trackId: null, scenario: [] }),

      setGroup: (code) => set({ groupCode: sanitizeGroupCode(code) }),

      setStudentName: (name) => set({ studentName: sanitizeStudentName(name) }),

      startScenario: (topics, options) => {
        const first = topics[0];
        if (!first) return;
        const { topicIndices, completedLevelIds } = get();
        const firstOpen = LEVELS_BY_TOPIC[first].findIndex(
          (l) => !completedLevelIds.includes(l.id)
        );
        set({
          scenario: topics,
          trackId: options?.trackId ?? null,
          onboardingSkipped: true,
          activeTopic: first,
          topicIndices: {
            ...topicIndices,
            [first]: firstOpen >= 0 ? firstOpen : 0,
          },
          ...(options?.exam !== undefined ? { examMode: options.exam } : {}),
          launchTypingMode: options?.typingMode ?? null,
          timerRunning: false,
          levelHadMistake: false,
          winStickyActive: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          summaryVisible: false,
        });
      },

      toggleSound: () => {
        set((s) => {
          const next = !s.soundEnabled;
          soundSynth.setEnabled(next);
          return { soundEnabled: next };
        });
      },

      toggleWinSticky: () => {
        set((s) => {
          const nextMeta = !s.winStickyActive;
          return {
            winStickyActive: nextMeta,
            virtualModifiers: { ...s.virtualModifiers, meta: nextMeta },
          };
        });
      },

      setWinSticky: (val) =>
        set((s) => ({
          winStickyActive: val,
          virtualModifiers: { ...s.virtualModifiers, meta: val },
        })),

      toggleVirtualModifier: (mod) => {
        set((s) => {
          const nextVal = !s.virtualModifiers[mod];
          return {
            virtualModifiers: { ...s.virtualModifiers, [mod]: nextVal },
            winStickyActive: mod === "meta" ? nextVal : s.winStickyActive,
          };
        });
      },

      clearVirtualModifiers: () => {
        set({
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          winStickyActive: false,
        });
      },

      setFullscreenLocked: (val) => set({ isFullscreenLocked: val }),

      resetAllProgress: () => {
        set({
          activeTopic: "typing",
          topicIndices: { ...INITIAL_TOPIC_INDICES },
          completedLevelIds: [],
          elapsedMs: 0,
          timerRunning: false,
          combo: 0,
          maxCombo: 0,
          totalErrors: 0,
          levelHadMistake: false,
          mistakesMap: {},
          typingStats: { ...INITIAL_TYPING_STATS },
          speedTestRecords: {},
          scenario: [],
          trackId: null,
          onboardingSkipped: false,
          launchTypingMode: null,
          winStickyActive: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          summaryVisible: false,
        });
      },
    }),
    {
      name: SESSION_STORAGE_KEY,
      version: SESSION_STORAGE_VERSION,
      migrate: (persisted) =>
        sanitizePersistedSession(persisted) as SessionState,
      merge: (persisted, current) => ({
        ...current,
        ...sanitizePersistedSession(persisted),
      }),
      partialize: (state) => ({
        activeTopic: state.activeTopic,
        topicIndices: state.topicIndices,
        completedLevelIds: state.completedLevelIds,
        elapsedMs: state.elapsedMs,
        combo: state.combo,
        maxCombo: state.maxCombo,
        totalErrors: state.totalErrors,
        mistakesMap: state.mistakesMap,
        typingStats: state.typingStats,
        speedTestRecords: state.speedTestRecords,
        examMode: state.examMode,
        soundEnabled: state.soundEnabled,
        groupCode: state.groupCode,
        studentName: state.studentName,
        scenario: state.scenario,
        trackId: state.trackId,
        typingView: state.typingView,
        onboardingSkipped: state.onboardingSkipped,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          soundSynth.setEnabled(state.soundEnabled);
        }
      },
    }
  )
);
