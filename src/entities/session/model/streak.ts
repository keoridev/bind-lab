import {
  LEVELS_BY_TOPIC,
  TOTAL_ALL_LEVELS,
  countMainCompleted,
} from "@/entities/level";
import type { SpeedTestRecord, TypingStats } from "./store";

export interface CalendarDay {
  date: string;
  active: boolean;
  isToday: boolean;
}

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  practicedToday: boolean;
  totalActiveDays: number;
  last28Days: CalendarDay[];
}

export type AchievementIconKey =
  | "spark"
  | "flame"
  | "target"
  | "gauge"
  | "keyboard"
  | "file"
  | "windows"
  | "trophy";

export interface AchievementItem {
  id: string;
  title: string;
  desc: string;
  icon: AchievementIconKey;
  unlocked: boolean;
  progressText: string;
}

/** Локальная дата формата YYYY-MM-DD (без смещения UTC). */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, delta: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + delta);
  return next;
}

/** Считает текущий и лучший стрик дней подряд, а также сетку последних 28 дней. */
export function computeStreakStats(
  activityDates: string[],
  now: Date = new Date()
): StreakStats {
  const validSet = new Set(
    activityDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getLocalDateKey(addDays(now, -1));
  const practicedToday = validSet.has(todayKey);

  // Текущий стрик: считаем от сегодня, либо от вчера (если сегодня ещё не занимался)
  let currentStreak = 0;
  let cursorOffset = practicedToday ? 0 : validSet.has(yesterdayKey) ? -1 : 1;
  if (cursorOffset <= 0) {
    while (validSet.has(getLocalDateKey(addDays(now, cursorOffset)))) {
      currentStreak += 1;
      cursorOffset -= 1;
    }
  }

  // Лучший стрик за всё время
  const sorted = Array.from(validSet).sort();
  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    if (i === 0) {
      run = 1;
    } else {
      const prev = new Date(`${sorted[i - 1]}T00:00:00`);
      const curr = new Date(`${sorted[i]}T00:00:00`);
      const diffDays = Math.round(
        (curr.getTime() - prev.getTime()) / 86_400_000
      );
      run = diffDays === 1 ? run + 1 : 1;
    }
    if (run > bestStreak) bestStreak = run;
  }

  // Календарь последних 28 дней (4 недели)
  const last28Days: CalendarDay[] = [];
  for (let i = 27; i >= 0; i -= 1) {
    const key = getLocalDateKey(addDays(now, -i));
    last28Days.push({
      date: key,
      active: validSet.has(key),
      isToday: i === 0,
    });
  }

  return {
    currentStreak,
    bestStreak,
    practicedToday,
    totalActiveDays: validSet.size,
    last28Days,
  };
}

export function computeAchievements(input: {
  completedLevelIds: string[];
  bestStreak: number;
  maxCombo: number;
  typingStats: TypingStats;
  speedTestRecords: Record<string, SpeedTestRecord>;
}): AchievementItem[] {
  const {
    completedLevelIds,
    bestStreak,
    maxCombo,
    typingStats,
    speedTestRecords,
  } = input;

  const doneSet = new Set(completedLevelIds);
  const doneCount = countMainCompleted(completedLevelIds);

  const typingLevels = LEVELS_BY_TOPIC.typing;
  const keysLevels = typingLevels.filter((l) => l.typingTrack === "keys");
  const keysDone = keysLevels.filter((l) => doneSet.has(l.id)).length;

  const notepadLevels = LEVELS_BY_TOPIC.notepad;
  const notepadDone = notepadLevels.filter((l) => doneSet.has(l.id)).length;

  const windowsLevels = LEVELS_BY_TOPIC.windows;
  const windowsDone = windowsLevels.filter((l) => doneSet.has(l.id)).length;

  const bestSpeedTestCpm = Object.values(speedTestRecords).reduce(
    (max, r) => Math.max(max, r.cpm),
    0
  );
  const peakCpm = Math.max(typingStats.bestCpm, bestSpeedTestCpm);

  return [
    {
      id: "first_step",
      title: "Первый шаг",
      desc: "Пройди свой первый уровень в BindLab",
      icon: "spark",
      unlocked: doneCount >= 1,
      progressText: `${Math.min(doneCount, 1)}/1`,
    },
    {
      id: "streak_3",
      title: "Привычка",
      desc: "Занимайся 3 дня подряд без пропусков",
      icon: "flame",
      unlocked: bestStreak >= 3,
      progressText: `${Math.min(bestStreak, 3)}/3 дн.`,
    },
    {
      id: "streak_7",
      title: "Неделя ритма",
      desc: "Держи серию 7 дней подряд",
      icon: "flame",
      unlocked: bestStreak >= 7,
      progressText: `${Math.min(bestStreak, 7)}/7 дн.`,
    },
    {
      id: "combo_5",
      title: "Точная рука",
      desc: "Набери серию x5 уровней без ошибок",
      icon: "target",
      unlocked: maxCombo >= 5,
      progressText: `x${Math.min(maxCombo, 5)}/x5`,
    },
    {
      id: "speed_150",
      title: "Быстрый набор",
      desc: "Достигни скорости 150 Зн/мин",
      icon: "gauge",
      unlocked: peakCpm >= 150,
      progressText: `${Math.min(peakCpm, 150)}/150`,
    },
    {
      id: "keys_master",
      title: "Мастер клавиш",
      desc: "Пройди весь курс «Изучение клавиш»",
      icon: "keyboard",
      unlocked: keysLevels.length > 0 && keysDone >= keysLevels.length,
      progressText: `${keysDone}/${keysLevels.length}`,
    },
    {
      id: "notepad_master",
      title: "Редактор профи",
      desc: "Освой все уровни «Блокнота»",
      icon: "file",
      unlocked: notepadLevels.length > 0 && notepadDone >= notepadLevels.length,
      progressText: `${notepadDone}/${notepadLevels.length}`,
    },
    {
      id: "windows_master",
      title: "Покоритель Windows",
      desc: "Пройди все уровни симулятора Windows",
      icon: "windows",
      unlocked: windowsLevels.length > 0 && windowsDone >= windowsLevels.length,
      progressText: `${windowsDone}/${windowsLevels.length}`,
    },
    {
      id: "all_course",
      title: "Выпускник BindLab",
      desc: `Пройди все ${TOTAL_ALL_LEVELS} уровней курса`,
      icon: "trophy",
      unlocked: doneCount >= TOTAL_ALL_LEVELS,
      progressText: `${doneCount}/${TOTAL_ALL_LEVELS}`,
    },
  ];
}
