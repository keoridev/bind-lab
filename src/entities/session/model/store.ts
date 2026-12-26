import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  ALL_TOPIC_KEYS,
  LEGACY_TYPING_IDS_V4,
  LEGACY_TYPING_IDS_V5,
  LEVELS_BY_TOPIC,
  LabSectionSchema,
  COURSE_TOPICS,
  UPCOMING_TOPICS,
  TOTAL_ALL_LEVELS,
  countMainCompleted,
  isLabTopic,
  isCustomLevelId,
  type LabSection,
  type TopicKey,
  type TopicLevel,
} from "@/entities/level";
import { profileKey, soundSynth } from "@/shared/lib";
import { FIXCODE_DRAFTS_STORAGE_KEY } from "@/shared/config";
import {
  mergeKeyStats,
  sanitizeKeyStats,
  type KeyLayout,
  type KeyStat,
  type KeyStats,
} from "./keyStats";
import {
  compareWithRecord,
  isValidRecordTime,
  sanitizeLevelRecords,
  type LevelRecords,
  type RecordResult,
} from "./levelRecords";
import {
  addGameResult,
  EMPTY_GAME_STATS,
  type GameStats,
  sanitizeGameStats,
} from "./gameStats";
import { type ArtPage, type Artbook, sanitizeArtbook } from "./artbook";
import { getLocalDateKey } from "./streak";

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

export type TypingHubMode = "keys" | "touch" | "inspector";

export interface SessionState {
  activeTopic: TopicKey;
  /** Раздел вкладки «Тест» (лаборатории), который открыт сейчас. */
  labSection: LabSection;
  typingMode: TypingHubMode;
  /** Открыт стартовый экран; не сохраняется, закрывается с выбором раздела. */
  homeOpen: boolean;
  topicIndices: Record<TopicKey, number>;
  completedLevelIds: string[];
  /** Даты занятий (YYYY-MM-DD) для расчёта стрика и календаря активности */
  activityDates: string[];
  elapsedMs: number;
  /** Время занятий отдельно по каждой вкладке (Печать, Блокнот…), мс. */
  topicElapsedMs: Partial<Record<TopicKey, number>>;
  /** Лучшее время каждого уровня, мс. */
  levelRecords: LevelRecords;
  /** Сколько ученик уже занимался непройденным уроком, мс: по этому видно, где он застрял. */
  levelTimeMs: Record<string, number>;
  timerRunning: boolean;
  combo: number;
  maxCombo: number;
  totalErrors: number;
  levelHadMistake: boolean;
  mistakesMap: Record<string, MistakeEntry>;
  typingStats: TypingStats;
  speedTestRecords: Record<string, SpeedTestRecord>;
  /** Попадания и промахи по символам (RU/EN) — основа режима «Повтор слабых». */
  keyStats: KeyStats;
  /** Победы и рекорды в играх. */
  gameStats: GameStats;
  /** Наклейки, которые ребёнок уже видел: второй раз не празднуем. */
  seenStickers: string[];
  /** Найденные пасхалки. */
  secrets: string[];
  /** Раскраски. */
  artbook: Artbook;
  examMode: boolean;
  soundEnabled: boolean;
  mascotEnabled: boolean;
  winStickyActive: boolean;
  virtualModifiers: VirtualModifiers;
  isFullscreenLocked: boolean;
  summaryVisible: boolean;
  /** Растёт при каждом сбросе прогресса — виджеты с локальным состоянием по нему перезапускаются. Не сохраняется. */
  progressEpoch: number;

  switchTopic: (topic: TopicKey) => void;
  recordKeyStats: (layout: KeyLayout, batch: Record<string, KeyStat>) => void;
  recordGame: (result: Partial<GameStats>) => void;
  markStickersSeen: (ids: readonly string[]) => void;
  findSecret: (id: string) => void;
  saveArt: (pageId: string, page: Omit<ArtPage, "at">) => void;
  setLabSection: (section: LabSection) => void;
  setTypingMode: (mode: TypingHubMode) => void;
  goToLevel: (index: number) => void;
  openHome: () => void;
  /** Открыть конкретный урок (кнопка «Начать / Продолжить»). */
  openLesson: (topic: TopicKey, index: number) => void;
  ensureTimer: () => void;
  stopTimer: () => void;
  /** onLesson = false — открыт тест скорости или справочник, а не сам урок. */
  addElapsedMs: (deltaMs: number, onLesson?: boolean) => void;
  completeLevel: (level: TopicLevel) => {
    allCompleted: boolean;
    nextTopic?: TopicKey;
  };
  /** Записывает время уровня, если оно лучше прежнего. null — время не засчитано. */
  saveLevelTime: (levelId: string, timeMs: number) => RecordResult | null;
  registerMistake: (level: TopicLevel) => void;
  recordTypingResult: (chars: number, errors: number, timeMs: number) => void;
  saveSpeedTestRecord: (modeKey: string, record: SpeedTestRecord) => boolean;
  toggleExamMode: () => void;
  toggleSound: () => void;
  toggleMascot: () => void;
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
  fixcode: 0,
};

/** Ключ localStorage, под которым хранится прогресс. */
export const SESSION_STORAGE_KEY = profileKey("bindlab-progress-v3");
/** Версия формы сохранённого состояния; повышать при изменении структуры. */
export const SESSION_STORAGE_VERSION = 6;

const KNOWN_LEVEL_IDS = new Set(
  ALL_TOPIC_KEYS.flatMap((t) => LEVELS_BY_TOPIC[t].map((l) => l.id))
);

export type PersistedSession = Partial<
  Pick<
    SessionState,
    | "activeTopic"
    | "labSection"
    | "topicIndices"
    | "completedLevelIds"
    | "activityDates"
    | "elapsedMs"
    | "topicElapsedMs"
    | "levelRecords"
    | "levelTimeMs"
    | "combo"
    | "maxCombo"
    | "totalErrors"
    | "mistakesMap"
    | "typingStats"
    | "speedTestRecords"
    | "keyStats"
    | "gameStats"
    | "seenStickers"
    | "secrets"
    | "artbook"
    | "examMode"
    | "soundEnabled"
    | "mascotEnabled"
  >
>;

/**
 * До версии 5 курс «Печать» был короче, а `topicIndices.typing` — это позиция в списке.
 * Переводим старую позицию в новую по id урока, чтобы пользователь остался на том же уроке.
 */
export function remapLegacyTypingIndex(
  raw: unknown,
  legacyIds: readonly string[] = LEGACY_TYPING_IDS_V4
): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const state = raw as PersistedSession;
  const oldIdx = state.topicIndices?.typing;
  if (typeof oldIdx !== "number" || !Number.isInteger(oldIdx)) return raw;
  const legacyId = legacyIds[oldIdx];
  const newIdx = legacyId
    ? LEVELS_BY_TOPIC.typing.findIndex((l) => l.id === legacyId)
    : -1;
  return {
    ...state,
    topicIndices: {
      ...state.topicIndices,
      typing: newIdx >= 0 ? newIdx : 0,
    },
  };
}

/**
 * Перенос индекса «Печати» по id уровней из списка той версии, в которой сохранён прогресс.
 * Все старые id живы в текущем списке, поэтому цепочка не нужна: достаточно одного перехода.
 */
export function migrateTypingIndex(raw: unknown, version: number): unknown {
  if (version < 5) return remapLegacyTypingIndex(raw, LEGACY_TYPING_IDS_V4);
  if (version < 6) return remapLegacyTypingIndex(raw, LEGACY_TYPING_IDS_V5);
  return raw;
}

/**
 * Приводит сохранённое состояние к актуальному набору уровней:
 * убирает id удалённых уровней и индексы, вышедшие за пределы темы.
 */
/** Оставляет только известные вкладки с конечным неотрицательным временем. */
export function sanitizeTopicElapsed(raw: unknown): Partial<Record<TopicKey, number>> {
  const out: Partial<Record<TopicKey, number>> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const topic of ALL_TOPIC_KEYS) {
    const v = (raw as Record<string, unknown>)[topic];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) out[topic] = v;
  }
  return out;
}

/** Урок уже открывали в этой вкладке: после F5 возвращаем в него, а не на стартовый экран. */
const LESSON_OPENED_KEY = "bindlab-lesson-opened";

function readLessonOpened(): boolean {
  try {
    return sessionStorage.getItem(LESSON_OPENED_KEY) === "1";
  } catch {
    return false;
  }
}

function markLessonOpened(): void {
  try {
    sessionStorage.setItem(LESSON_OPENED_KEY, "1");
  } catch {
    // без sessionStorage после F5 просто откроется стартовый экран
  }
}

function sanitizeStickerIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((id): id is string => typeof id === "string" && /^[a-z0-9_]{1,40}$/.test(id)))];
}

export function sanitizePersistedSession(raw: unknown): PersistedSession {
  if (!raw || typeof raw !== "object") return {};
  const state = {
    ...(raw as PersistedSession & { summaryVisible?: unknown }),
  };
  delete state.summaryVisible;

  // Раздел мог пропасть из меню (Windows, Браузер ещё не готовы) — возвращаем в «Печать»
  if (
    !state.activeTopic ||
    !ALL_TOPIC_KEYS.includes(state.activeTopic) ||
    UPCOMING_TOPICS.includes(state.activeTopic)
  ) {
    state.activeTopic = "typing";
  }

  const parsedSection = LabSectionSchema.safeParse(state.labSection);
  state.labSection = parsedSection.success ? parsedSection.data : "fixcode";

  const indices = { ...INITIAL_TOPIC_INDICES };
  for (const topic of ALL_TOPIC_KEYS) {
    const value = state.topicIndices?.[topic];
    const max = LEVELS_BY_TOPIC[topic].length - 1;
    indices[topic] =
      typeof value === "number" && Number.isInteger(value)
        ? Math.min(Math.max(value, 0), max)
        : 0;
  }
  state.topicIndices = indices;

  state.completedLevelIds = Array.isArray(state.completedLevelIds)
    ? [...new Set(state.completedLevelIds.filter((id) => KNOWN_LEVEL_IDS.has(id) || isCustomLevelId(id)))]
    : [];

  state.keyStats = sanitizeKeyStats(state.keyStats);

  state.gameStats = sanitizeGameStats(state.gameStats);
  state.seenStickers = sanitizeStickerIds(state.seenStickers);
  state.secrets = sanitizeStickerIds(state.secrets);
  state.artbook = sanitizeArtbook(state.artbook);

  state.topicElapsedMs = sanitizeTopicElapsed(state.topicElapsedMs);

  state.levelRecords = sanitizeLevelRecords(
    state.levelRecords,
    (id) => KNOWN_LEVEL_IDS.has(id) || isCustomLevelId(id)
  );

  state.levelTimeMs = Object.fromEntries(
    Object.entries(
      state.levelTimeMs && typeof state.levelTimeMs === "object" ? state.levelTimeMs : {}
    ).filter(([id, ms]) => KNOWN_LEVEL_IDS.has(id) && Number.isFinite(ms) && ms > 0)
  );

  state.activityDates = Array.isArray(state.activityDates)
    ? [
        ...new Set(
          state.activityDates.filter(
            (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
          )
        ),
      ]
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

/** Время текущего урока. У пройденного не считаем: повтор — это не «застрял». */
function addLevelTime(s: SessionState, deltaMs: number): Record<string, number> {
  const id = LEVELS_BY_TOPIC[s.activeTopic][s.topicIndices[s.activeTopic]]?.id;
  if (!id || s.completedLevelIds.includes(id)) return s.levelTimeMs;
  return { ...s.levelTimeMs, [id]: (s.levelTimeMs[id] ?? 0) + deltaMs };
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set, get) => ({
      activeTopic: "typing",
      labSection: "fixcode",
      typingMode: "keys",
      homeOpen: !readLessonOpened(),
      topicIndices: { ...INITIAL_TOPIC_INDICES },
      completedLevelIds: [],
      activityDates: [],
      elapsedMs: 0,
      topicElapsedMs: {},
      levelRecords: {},
      levelTimeMs: {},
      timerRunning: false,
      combo: 0,
      maxCombo: 0,
      totalErrors: 0,
      levelHadMistake: false,
      mistakesMap: {},
      typingStats: { ...INITIAL_TYPING_STATS },
      speedTestRecords: {},
      keyStats: {},
      gameStats: { ...EMPTY_GAME_STATS },
      seenStickers: [],
      secrets: [],
      artbook: {},
      examMode: false,
      soundEnabled: true,
      mascotEnabled: true,
      winStickyActive: false,
      virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
      isFullscreenLocked: false,
      summaryVisible: false,
      progressEpoch: 0,

      recordKeyStats: (layout, batch) => {
        set((state) => ({ keyStats: mergeKeyStats(state.keyStats, layout, batch) }));
      },

      recordGame: (result) =>
        set((state) => ({ gameStats: addGameResult(state.gameStats, result) })),

      markStickersSeen: (ids) =>
        set((state) => ({ seenStickers: [...new Set([...state.seenStickers, ...ids])] })),

      findSecret: (id) =>
        set((state) => (state.secrets.includes(id) ? state : { secrets: [...state.secrets, id] })),

      saveArt: (pageId, page) =>
        set((state) => ({ artbook: { ...state.artbook, [pageId]: { ...page, at: Date.now() } } })),

      openHome: () => set({ homeOpen: true, timerRunning: false }),

      openLesson: (topic, index) => {
        const track = LEVELS_BY_TOPIC[topic][index]?.typingTrack;
        if (track) set({ typingMode: track });
        get().switchTopic(topic);
        get().goToLevel(index);
      },

      switchTopic: (topic) => {
        markLessonOpened();
        set({
          homeOpen: false,
          activeTopic: topic,
          timerRunning: false,
          levelHadMistake: false,
          winStickyActive: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          summaryVisible: false,
        });
      },

      setLabSection: (section) => {
        set({
          labSection: section,
          timerRunning: false,
          levelHadMistake: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
        });
      },

      setTypingMode: (mode) => {
        const { topicIndices, completedLevelIds } = get();
        if (mode === "inspector") {
          set({ typingMode: mode, timerRunning: false });
          return;
        }
        const typingLevels = LEVELS_BY_TOPIC.typing;
        const currentLvl = typingLevels[topicIndices.typing ?? 0];
        if (currentLvl?.typingTrack === mode) {
          set({ typingMode: mode });
          return;
        }
        const firstIncomplete = typingLevels.findIndex(
          (l) => l.typingTrack === mode && !completedLevelIds.includes(l.id)
        );
        const firstInTrack = typingLevels.findIndex(
          (l) => l.typingTrack === mode
        );
        const targetIdx =
          firstIncomplete !== -1
            ? firstIncomplete
            : firstInTrack !== -1
              ? firstInTrack
              : 0;
        set({
          typingMode: mode,
          topicIndices: { ...topicIndices, typing: targetIdx },
          timerRunning: false,
          levelHadMistake: false,
        });
      },

      goToLevel: (index) => {
        const { activeTopic, topicIndices, typingMode } = get();
        const max = LEVELS_BY_TOPIC[activeTopic].length;
        if (index < 0 || index >= max) return;
        const targetLevel = LEVELS_BY_TOPIC[activeTopic][index];
        const nextTypingMode =
          activeTopic === "typing" &&
          typingMode !== "inspector" &&
          targetLevel?.typingTrack
            ? targetLevel.typingTrack
            : typingMode;
        set({
          topicIndices: { ...topicIndices, [activeTopic]: index },
          typingMode: nextTypingMode,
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

      addElapsedMs: (deltaMs, onLesson = true) => {
        if (!get().timerRunning || get().summaryVisible) return;
        set((s) => ({
          levelTimeMs: onLesson ? addLevelTime(s, deltaMs) : s.levelTimeMs,
          elapsedMs: s.elapsedMs + deltaMs,
          topicElapsedMs: {
            ...s.topicElapsedMs,
            [s.activeTopic]: (s.topicElapsedMs[s.activeTopic] ?? 0) + deltaMs,
          },
        }));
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
        const todayKey = getLocalDateKey();
        const prevDates = get().activityDates;
        const nextActivityDates = prevDates.includes(todayKey)
          ? prevDates
          : [...prevDates, todayKey];

        if (curIdx < topicLevels.length - 1) {
          const nextLevel = topicLevels[curIdx + 1];
          set({
            completedLevelIds: nextCompleted,
            activityDates: nextActivityDates,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            levelHadMistake: false,
            winStickyActive: false,
            timerRunning: false,
            ...(activeTopic === "typing" && nextLevel?.typingTrack
              ? { typingMode: nextLevel.typingTrack }
              : {}),
            topicIndices: { ...topicIndices, [activeTopic]: curIdx + 1 },
          });
          return { allCompleted: false };
        }

        if (isLabTopic(activeTopic)) {
          // Лаборатория — вне основного курса: остаёмся в ней, итоги не показываем.
          set({
            completedLevelIds: nextCompleted,
            activityDates: nextActivityDates,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            levelHadMistake: false,
            winStickyActive: false,
            timerRunning: false,
          });
          return { allCompleted: false };
        }

        if (countMainCompleted(nextCompleted) >= TOTAL_ALL_LEVELS) {
          set({
            completedLevelIds: nextCompleted,
            activityDates: nextActivityDates,
            combo: nextCombo,
            maxCombo: nextMaxCombo,
            timerRunning: false,
            summaryVisible: true,
          });
          return { allCompleted: true };
        }

        const nextTopic = COURSE_TOPICS.find((t) =>
          LEVELS_BY_TOPIC[t].some((l) => !nextCompleted.includes(l.id))
        );

        if (nextTopic) {
          const nextIdx = LEVELS_BY_TOPIC[nextTopic].findIndex(
            (l) => !nextCompleted.includes(l.id)
          );
          set({
            completedLevelIds: nextCompleted,
            activityDates: nextActivityDates,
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
          activityDates: nextActivityDates,
          combo: nextCombo,
          maxCombo: nextMaxCombo,
          timerRunning: false,
          summaryVisible: true,
        });
        return { allCompleted: true };
      },

      saveLevelTime: (levelId, timeMs) => {
        if (!isValidRecordTime(timeMs)) return null;
        const { levelRecords } = get();
        const result = compareWithRecord(levelRecords, levelId, timeMs);
        if (result.isRecord) {
          set({ levelRecords: { ...levelRecords, [levelId]: Math.round(timeMs) } });
        }
        return result;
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
        const todayKey = getLocalDateKey();
        set((state) => ({
          activityDates: state.activityDates.includes(todayKey)
            ? state.activityDates
            : [...state.activityDates, todayKey],
          ...(isNewRecord
            ? {
                speedTestRecords: {
                  ...state.speedTestRecords,
                  [modeKey]: record,
                },
              }
            : {}),
        }));
        return isNewRecord;
      },

      toggleExamMode: () => {
        set((s) => ({ examMode: !s.examMode }));
      },

      toggleSound: () => {
        set((s) => {
          const next = !s.soundEnabled;
          soundSynth.setEnabled(next);
          return { soundEnabled: next };
        });
      },

      toggleMascot: () => {
        set((s) => ({ mascotEnabled: !s.mascotEnabled }));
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
        try {
          // Черновики кода «Почини код» — тоже прогресс: без этого после сброса остаётся решённый код
          localStorage.removeItem(FIXCODE_DRAFTS_STORAGE_KEY);
        } catch {
          /* хранилище недоступно */
        }
        set((state) => ({
          // Остаёмся в текущем разделе: сброс не должен перекидывать ученика в «Печать»
          activeTopic: state.activeTopic,
          progressEpoch: state.progressEpoch + 1,
          topicIndices: { ...INITIAL_TOPIC_INDICES },
          completedLevelIds: [],
          elapsedMs: 0,
          topicElapsedMs: {},
          levelRecords: {},
          levelTimeMs: {},
          timerRunning: false,
          combo: 0,
          maxCombo: 0,
          totalErrors: 0,
          levelHadMistake: false,
          mistakesMap: {},
          typingStats: { ...INITIAL_TYPING_STATS },
          speedTestRecords: {},
          keyStats: {},
          gameStats: { ...EMPTY_GAME_STATS },
          // Дни занятий сброс не трогает, поэтому и наклейки за них второй раз не выдаём
          seenStickers: state.seenStickers.filter((id) => /^(streak|day|new_year)/.test(id)),
          secrets: [],
          artbook: {},
          winStickyActive: false,
          virtualModifiers: { ...INITIAL_VIRTUAL_MODIFIERS },
          summaryVisible: false,
        }));
      },
    }),
    {
      name: SESSION_STORAGE_KEY,
      version: SESSION_STORAGE_VERSION,
      migrate: (persisted, version) =>
        sanitizePersistedSession(
          migrateTypingIndex(persisted, version)
        ) as SessionState,
      merge: (persisted, current) => ({
        ...current,
        ...sanitizePersistedSession(persisted),
      }),
      partialize: (state) => ({
        activeTopic: state.activeTopic,
        labSection: state.labSection,
        topicIndices: state.topicIndices,
        completedLevelIds: state.completedLevelIds,
        activityDates: state.activityDates,
        elapsedMs: state.elapsedMs,
        topicElapsedMs: state.topicElapsedMs,
        levelRecords: state.levelRecords,
        levelTimeMs: state.levelTimeMs,
        combo: state.combo,
        maxCombo: state.maxCombo,
        totalErrors: state.totalErrors,
        mistakesMap: state.mistakesMap,
        typingStats: state.typingStats,
        speedTestRecords: state.speedTestRecords,
        keyStats: state.keyStats,
        gameStats: state.gameStats,
        seenStickers: state.seenStickers,
        secrets: state.secrets,
        artbook: state.artbook,
        examMode: state.examMode,
        soundEnabled: state.soundEnabled,
        mascotEnabled: state.mascotEnabled,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          soundSynth.setEnabled(state.soundEnabled);
          const curTyping =
            LEVELS_BY_TOPIC.typing[state.topicIndices.typing ?? 0];
          if (curTyping?.typingTrack) {
            state.typingMode = curTyping.typingTrack;
          }
        }
      },
    }
  )
);
