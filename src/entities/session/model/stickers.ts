import { countMainCompleted, LEVELS_BY_TOPIC, TOTAL_ALL_LEVELS } from "@/entities/level";
import type { SessionState } from "./store";
import { computeStreakStats } from "./streak";

export type StickerPage = "lessons" | "streak" | "speed" | "games";
export type StickerRank = "common" | "rare" | "legend";

export interface Sticker {
  id: string;
  page: StickerPage;
  rank: StickerRank;
  title: string;
  /** Что сделать, чтобы получить. */
  how: string;
  value: number;
  goal: number;
  unlocked: boolean;
}

export const STICKER_PAGES: readonly { id: StickerPage; title: string }[] = [
  { id: "lessons", title: "Уроки" },
  { id: "streak", title: "Дни подряд" },
  { id: "speed", title: "Скорость" },
  { id: "games", title: "Игры" },
];

/** Из чего считаются наклейки. */
export type StickerSource = Pick<
  SessionState,
  | "completedLevelIds"
  | "activityDates"
  | "maxCombo"
  | "mistakesMap"
  | "typingStats"
  | "speedTestRecords"
  | "gameStats"
  | "seenStickers"
>;

type Row = [id: string, rank: StickerRank, title: string, how: string, value: number, goal: number];

/** Сколько ошибок в уроке считается «не сдаюсь». */
const PERSIST_MISTAKES = 10;
const COLLECTOR_GOAL = 20;

/** Занятие в новогодние дни: с 20 декабря по 10 января. */
function isNewYearDate(date: string): boolean {
  const md = date.slice(5);
  return md >= "12-20" || md <= "01-10";
}

function pageOf(id: string): StickerPage {
  if (id.startsWith("streak") || id === "new_year") return "streak";
  if (id.startsWith("speed") || id === "chars_5000") return "speed";
  if (/^(race|team|chain|class|fall)/.test(id)) return "games";
  return "lessons";
}

export function computeStickers(s: StickerSource): Sticker[] {
  const done = new Set(s.completedLevelIds);
  const lessons = countMainCompleted(s.completedLevelIds);
  const bestStreak = computeStreakStats(s.activityDates).bestStreak;
  // Только проверка скорости: в уроке из одного слова скорость выходит случайной
  const cpm = Math.max(0, ...Object.values(s.speedTestRecords).map((r) => r.cpm));
  const hardest = Math.max(
    0,
    ...Object.entries(s.mistakesMap).map(([id, m]) => (done.has(id) ? m.count : 0)),
  );
  const g = s.gameStats;
  const part = (levels: readonly { id: string }[]): [number, number] => [
    levels.filter((l) => done.has(l.id)).length,
    levels.length,
  ];
  const keys = LEVELS_BY_TOPIC.typing.filter((l) => l.typingTrack === "keys");

  const rows: Row[] = [
    ["first_step", "common", "Первый шаг", "Пройди первый урок", lessons, 1],
    ["clean_1", "common", "Чистая работа", "Пройди урок без ошибок", s.maxCombo, 1],
    ["lessons_10", "common", "Поехали!", "Пройди 10 уроков", lessons, 10],
    ["combo_5", "common", "Точно в цель", "Пройди 5 уроков подряд без ошибок", s.maxCombo, 5],
    ["persist", "rare", "Упорная черепаха", `Пройди урок, в котором было ${PERSIST_MISTAKES} ошибок`, hardest, PERSIST_MISTAKES],
    ["lessons_30", "rare", "На всех парах", "Пройди 30 уроков", lessons, 30],
    ["combo_15", "rare", "Глаз орла", "Пройди 15 уроков подряд без ошибок", s.maxCombo, 15],
    ["mouse_master", "rare", "Друг мышки", "Пройди весь раздел «Мышь»", ...part(LEVELS_BY_TOPIC.mouse)],
    ["touchpad_master", "rare", "Ловкий осьминог", "Пройди весь раздел «Тачпад»", ...part(LEVELS_BY_TOPIC.touchpad)],
    ["notepad_master", "rare", "Острый карандаш", "Пройди весь раздел «Блокнот»", ...part(LEVELS_BY_TOPIC.notepad)],
    ["keys_master", "rare", "Мастер клавиш", "Пройди все уроки про клавиши", ...part(keys)],
    ["fix_5", "rare", "Охота на жуков", "Почини код в 5 заданиях", part(LEVELS_BY_TOPIC.fixcode)[0], 5],
    ["lessons_60", "rare", "Выше облаков", "Пройди 60 уроков", lessons, 60],
    ["all_course", "legend", "Выпускник BindLab", `Пройди все уроки, их ${TOTAL_ALL_LEVELS}`, lessons, TOTAL_ALL_LEVELS],

    ["streak_3", "common", "Огонёк", "Занимайся 3 дня подряд", bestStreak, 3],
    ["new_year", "common", "Новогодний снеговик", "Пройди урок в новогодние дни", s.activityDates.filter(isNewYearDate).length, 1],
    ["streak_7", "rare", "Неделя подряд", "Занимайся 7 дней подряд", bestStreak, 7],
    ["streak_14", "rare", "Вулкан", "Занимайся 14 дней подряд", bestStreak, 14],
    ["streak_30", "legend", "Дракон", "Занимайся 30 дней подряд", bestStreak, 30],

    ["speed_100", "common", "Быстрый кролик", "Набери 100 букв в минуту в «Проверить скорость»", cpm, 100],
    ["speed_150", "rare", "Галоп", "Набери 150 букв в минуту в «Проверить скорость»", cpm, 150],
    ["chars_5000", "rare", "Мудрая сова", "Напечатай 5000 букв", s.typingStats.totalChars, 5000],
    ["speed_200", "rare", "Молния", "Набери 200 букв в минуту в «Проверить скорость»", cpm, 200],
    ["speed_300", "legend", "Ракета", "Набери 300 букв в минуту в «Проверить скорость»", cpm, 300],

    ["race_finish", "common", "На финише", "Допечатай гонку до конца", g.raceFinishes, 1],
    ["race_win", "common", "Первая победа", "Приди первым в гонке", g.raceWins, 1],
    ["fall_30", "common", "Мягкая посадка", "Поймай 30 слов за одну игру", g.fallBestWords, 30],
    ["chain_win", "common", "Крепкое звено", "Победи в цепочке слов", g.chainWins, 1],
    ["team_win", "rare", "Дружный улей", "Победи с командой в гонке", g.teamWins, 1],
    ["chain_words_50", "rare", "Говорун", "Назови 50 слов в цепочке", g.chainWords, 50],
    ["fall_combo_20", "rare", "Комета", "Поймай 20 слов подряд без ошибок", g.fallBestCombo, 20],
    ["class_win", "rare", "Последний герой", "Останься последним в цепочке всем классом", g.classWins, 1],
    ["race_win_10", "legend", "Гроза трассы", "Победи в 10 гонках", g.raceWins, 10],
    ["fall_score", "legend", "Звезда неба", "Набери 5000 очков в падающих словах", g.fallBestScore, 5000],
  ];

  // Приклеенная наклейка остаётся навсегда, даже если в курсе прибавятся уроки
  const seen = new Set(s.seenStickers);
  const list = rows.map(([id, rank, title, how, value, goal]): Sticker => {
    const unlocked = seen.has(id) || value >= goal;
    return { id, page: pageOf(id), rank, title, how, goal, unlocked, value: unlocked ? goal : Math.floor(value) };
  });
  const count = list.filter((x) => x.unlocked).length;
  const collected = seen.has("collector") || count >= COLLECTOR_GOAL;
  list.splice(rows.findIndex((r) => r[0] === "all_course") + 1, 0, {
    id: "collector",
    page: "lessons",
    rank: "legend",
    title: "Коллекционер",
    how: `Собери ${COLLECTOR_GOAL} наклеек`,
    value: collected ? COLLECTOR_GOAL : count,
    goal: COLLECTOR_GOAL,
    unlocked: collected,
  });
  return list;
}

/** Полученные, но ещё не показанные ребёнку. */
export function freshStickers(s: StickerSource): Sticker[] {
  const seen = new Set(s.seenStickers);
  return computeStickers(s).filter((x) => x.unlocked && !seen.has(x.id));
}
