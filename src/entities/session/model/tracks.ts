import {
  isWithinDifficulty,
  LEVELS_BY_TOPIC,
  type Difficulty,
  type TopicKey,
  type TopicLevel,
} from "@/entities/level";

export type TrackId = "from-scratch" | "speed-up" | "check";
export const TRACK_IDS: TrackId[] = ["from-scratch", "speed-up", "check"];

export interface TrackDef {
  id: TrackId;
  title: string;
  /** Кому подойдёт: одна короткая строка */
  audience: string;
  /** Модули по порядку прохождения */
  topics: TopicKey[];
  /** Потолок сложности по модулю: остальное в этом треке не требуется */
  limits?: Partial<Record<TopicKey, Difficulty>>;
}

export const TRACKS: Record<TrackId, TrackDef> = {
  "from-scratch": {
    id: "from-scratch",
    title: "С нуля за ПК",
    audience: "Дети и те, кто впервые за компьютером",
    topics: ["mouse", "touchpad", "typing", "notepad"],
    // Простые комбинации — только базовые уровни Блокнота
    limits: { notepad: "beginner" },
  },
  "speed-up": {
    id: "speed-up",
    title: "Ускориться в работе и коде",
    audience: "Студенты и начинающие разработчики: уже кликаю и печатаю",
    topics: ["notepad", "browser", "windows"],
  },
  check: {
    id: "check",
    title: "Проверить себя",
    audience: "Хочу быстро оценить скорость или сдать экзамен",
    topics: ["typing"],
  },
};

/** Уровни модуля, которые входят в трек (с учётом потолка сложности). */
export function trackLevels(track: TrackDef, topic: TopicKey): TopicLevel[] {
  const max = track.limits?.[topic];
  return max
    ? LEVELS_BY_TOPIC[topic].filter((l) => isWithinDifficulty(l.difficulty, max))
    : LEVELS_BY_TOPIC[topic];
}

/** Все уровни трека по порядку модулей. */
export function trackScope(track: TrackDef): TopicLevel[] {
  return track.topics.flatMap((t) => trackLevels(track, t));
}

/** Трек с потолком сложности завершается, когда пройдены все его уровни. */
export function isTrackFinished(track: TrackDef, completedLevelIds: string[]): boolean {
  return (
    track.limits !== undefined &&
    trackScope(track).every((l) => completedLevelIds.includes(l.id))
  );
}
