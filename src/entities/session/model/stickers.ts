import { countMainCompleted, LEVELS_BY_TOPIC, TOTAL_ALL_LEVELS } from "@/entities/level";
import { artCounts } from "./artbook";
import type { SessionState } from "./store";
import { computeStreakStats } from "./streak";

export type StickerPage = "lessons" | "streak" | "speed" | "games" | "memes" | "art" | "secret";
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
  { id: "streak", title: "Дни" },
  { id: "speed", title: "Скорость" },
  { id: "games", title: "Игры" },
  { id: "memes", title: "Мемы" },
  { id: "art", title: "Творчество" },
  { id: "secret", title: "Тайник" },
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
  | "levelRecords"
  | "secrets"
  | "artbook"
>;

type Row = [id: string, rank: StickerRank, title: string, how: string, value: number, goal: number];

/** Сколько ошибок в уроке считается «не сдаюсь». */
const PERSIST_MISTAKES = 10;
/** Наклейки за другие наклейки: какая после какой стоит в книге. */
const COLLECTORS: readonly [id: string, after: string, rank: StickerRank, title: string, goal: number][] = [
  ["collector", "all_course", "legend", "Коллекционер", 20],
  ["collector_50", "collector", "legend", "Полный сундук", 50],
  ["collector_100", "collector_50", "legend", "Жар-птица", 100],
  ["meme_frog_gold", "meme_frog_cool", "legend", "Редчайший лягух", 60],
];
const ART_PAGES_TOTAL = 14;

/** Занятие в новогодние дни: с 20 декабря по 10 января. */
function isNewYearDate(date: string): boolean {
  const md = date.slice(5);
  return md >= "12-20" || md <= "01-10";
}

function pageOf(id: string): StickerPage {
  if (/^(streak|day|new_year)/.test(id)) return "streak";
  if (/^(speed|chars)/.test(id)) return "speed";
  if (id.startsWith("meme")) return "memes";
  if (id.startsWith("art")) return "art";
  if (id.startsWith("secret")) return "secret";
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
  const touch = part(LEVELS_BY_TOPIC.typing.filter((l) => l.typingTrack === "touch"));
  const fixed = part(LEVELS_BY_TOPIC.fixcode)[0];
  const notepad = part(LEVELS_BY_TOPIC.notepad);
  const mouse = part(LEVELS_BY_TOPIC.mouse);
  const days = s.activityDates.length;
  const onDays = (test: (monthDay: string, date: Date) => boolean) =>
    s.activityDates.filter((d) => test(d.slice(5), new Date(`${d}T12:00:00`))).length;
  const weekends = onDays((_, d) => d.getDay() === 0 || d.getDay() === 6);
  const chars = s.typingStats.totalChars;
  const records = Object.values(s.levelRecords);
  const tests = Object.values(s.speedTestRecords);
  const art = artCounts(s.artbook);
  const secret = (id: string) => (s.secrets.includes(id) ? 1 : 0);

  const rows: Row[] = [
    ["first_step", "common", "Первый шаг", "Пройди первый урок", lessons, 1],
    ["clean_1", "common", "Чистая работа", "Пройди урок без ошибок", s.maxCombo, 1],
    ["lessons_3", "common", "Разминка", "Пройди 3 урока", lessons, 3],
    ["fix_1", "common", "Первый ремонт", "Почини код в одном задании", fixed, 1],
    ["touch_5", "common", "Пальцы помнят", "Пройди 5 уроков слепой печати", touch[0], 5],
    ["lessons_10", "common", "Поехали!", "Пройди 10 уроков", lessons, 10],
    ["combo_5", "common", "Точно в цель", "Пройди 5 уроков подряд без ошибок", s.maxCombo, 5],
    ["combo_10", "common", "Меткий лучник", "Пройди 10 уроков подряд без ошибок", s.maxCombo, 10],
    ["lessons_20", "common", "Тяну как трактор", "Пройди 20 уроков", lessons, 20],
    ["records_10", "common", "Время пошло", "Поставь рекорд времени на 10 уровнях", records.length, 10],
    ["persist", "rare", "Упорная черепаха", `Пройди урок, в котором было ${PERSIST_MISTAKES} ошибок`, hardest, PERSIST_MISTAKES],
    ["lessons_30", "rare", "На всех парах", "Пройди 30 уроков", lessons, 30],
    ["combo_15", "rare", "Глаз орла", "Пройди 15 уроков подряд без ошибок", s.maxCombo, 15],
    ["combo_25", "legend", "Железные нервы", "Пройди 25 уроков подряд без ошибок", s.maxCombo, 25],
    ["lessons_45", "rare", "Выше крыш", "Пройди 45 уроков", lessons, 45],
    ["half", "rare", "Экватор", "Пройди половину всех уроков", lessons, Math.ceil(TOTAL_ALL_LEVELS / 2)],
    ["records_30", "rare", "Хранитель времени", "Поставь рекорд времени на 30 уровнях", records.length, 30],
    ["mouse_master", "rare", "Друг мышки", "Пройди весь раздел «Мышь»", ...mouse],
    ["touchpad_master", "rare", "Ловкий осьминог", "Пройди весь раздел «Тачпад»", ...part(LEVELS_BY_TOPIC.touchpad)],
    ["notepad_master", "rare", "Острый карандаш", "Пройди весь раздел «Блокнот»", ...notepad],
    ["keys_master", "rare", "Мастер клавиш", "Пройди все уроки про клавиши", ...part(keys)],
    ["fix_5", "rare", "Охота на жуков", "Почини код в 5 заданиях", fixed, 5],
    ["fix_10", "rare", "Паутина кода", "Почини код в 10 заданиях", fixed, 10],
    ["fix_20", "rare", "Робот-ремонтник", "Почини код в 20 заданиях", fixed, 20],
    ["touch_all", "rare", "Скрипач", "Пройди все уроки слепой печати", ...touch],
    ["lessons_60", "rare", "Выше облаков", "Пройди 60 уроков", lessons, 60],
    ["lessons_75", "rare", "Контакт есть", "Пройди 75 уроков", lessons, 75],
    ["all_course", "legend", "Выпускник BindLab", `Пройди все уроки, их ${TOTAL_ALL_LEVELS}`, lessons, TOTAL_ALL_LEVELS],

    ["streak_3", "common", "Огонёк", "Занимайся 3 дня подряд", bestStreak, 3],
    ["day_weekend", "common", "Выходные с пользой", "Позанимайся в субботу или воскресенье", weekends, 1],
    ["days_2", "common", "Росток", "Приходи 2 разных дня", days, 2],
    ["streak_5", "common", "Подсолнух", "Занимайся 5 дней подряд", bestStreak, 5],
    ["days_10", "common", "Уже подрастает", "Приходи 10 разных дней", days, 10],
    ["new_year", "common", "Новогодний снеговик", "Пройди урок в новогодние дни", s.activityDates.filter(isNewYearDate).length, 1],
    ["streak_7", "rare", "Неделя подряд", "Занимайся 7 дней подряд", bestStreak, 7],
    ["streak_14", "rare", "Вулкан", "Занимайся 14 дней подряд", bestStreak, 14],
    ["streak_21", "rare", "Большой кит", "Занимайся 21 день подряд", bestStreak, 21],
    ["days_30", "rare", "Целое дерево", "Приходи 30 разных дней", days, 30],
    ["days_60", "rare", "Свой край", "Приходи 60 разных дней", days, 60],
    ["streak_30", "legend", "Дракон", "Занимайся 30 дней подряд", bestStreak, 30],
    ["streak_50", "legend", "Мамонт", "Занимайся 50 дней подряд", bestStreak, 50],
    ["streak_100", "legend", "Вершина", "Занимайся 100 дней подряд", bestStreak, 100],
    ["days_100", "legend", "Свой замок", "Приходи 100 разных дней", days, 100],
    ["day_jan1", "rare", "Первый в году", "Позанимайся 1 января", onDays((md) => md === "01-01"), 1],
    ["day_space", "rare", "Поехали в космос", "Позанимайся 12 апреля", onDays((md) => md === "04-12"), 1],
    ["day_summer", "common", "Арбузное лето", "Позанимайся летом", onDays((md) => md >= "06-01" && md <= "08-31"), 1],
    ["day_school", "common", "Снова в школу", "Позанимайся в первую неделю сентября", onDays((md) => md >= "09-01" && md <= "09-07"), 1],
    ["day_pumpkin", "rare", "Тыквенный день", "Позанимайся 31 октября", onDays((md) => md === "10-31"), 1],
    ["day_friday13", "rare", "Не боюсь примет", "Позанимайся в пятницу 13-го", onDays((md, d) => md.endsWith("-13") && d.getDay() === 5), 1],

    ["speed_50", "common", "Улитка на старте", "Набери 50 букв в минуту в «Проверить скорость»", cpm, 50],
    ["chars_1000", "common", "Первые следы", "Напечатай 1000 букв", chars, 1000],
    ["speed_100", "common", "Быстрый кролик", "Набери 100 букв в минуту в «Проверить скорость»", cpm, 100],
    ["speed_150", "rare", "Галоп", "Набери 150 букв в минуту в «Проверить скорость»", cpm, 150],
    ["chars_5000", "rare", "Мудрая сова", "Напечатай 5000 букв", chars, 5000],
    ["speed_clean", "rare", "Сто из ста", "Пройди «Проверить скорость» без ошибок", tests.filter((t) => t.accuracy >= 100).length, 1],
    ["speed_modes", "common", "И так, и этак", "Проверь скорость в 3 разных режимах", tests.length, 3],
    ["chars_10000", "rare", "Труд слона", "Напечатай 10 000 букв", chars, 10_000],
    ["speed_200", "rare", "Молния", "Набери 200 букв в минуту в «Проверить скорость»", cpm, 200],
    ["speed_250", "rare", "На роликах", "Набери 250 букв в минуту в «Проверить скорость»", cpm, 250],
    ["chars_25000", "rare", "Целая полка", "Напечатай 25 000 букв", chars, 25_000],
    ["speed_300", "legend", "Ракета", "Набери 300 букв в минуту в «Проверить скорость»", cpm, 300],
    ["speed_400", "legend", "Болид", "Набери 400 букв в минуту в «Проверить скорость»", cpm, 400],
    ["chars_50000", "legend", "Планета букв", "Напечатай 50 000 букв", chars, 50_000],

    ["race_finish", "common", "На финише", "Допечатай гонку до конца", g.raceFinishes, 1],
    ["race_win", "common", "Первая победа", "Приди первым в гонке", g.raceWins, 1],
    ["race_win_3", "common", "Медаль", "Победи в 3 гонках", g.raceWins, 3],
    ["race_finish_10", "common", "Стёртые подошвы", "Допечатай 10 гонок", g.raceFinishes, 10],
    ["fall_15", "common", "Под зонтиком", "Поймай 15 слов за одну игру", g.fallBestWords, 15],
    ["fall_combo_10", "common", "Жонглёр", "Поймай 10 слов подряд без ошибок", g.fallBestCombo, 10],
    ["fall_score_1", "common", "Воздушный змей", "Набери 1000 очков в падающих словах", g.fallBestScore, 1000],
    ["fall_30", "common", "Мягкая посадка", "Поймай 30 слов за одну игру", g.fallBestWords, 30],
    ["chain_win", "common", "Крепкое звено", "Победи в цепочке слов", g.chainWins, 1],
    ["chain_win_5", "rare", "Цепная реакция", "Победи в цепочке 5 раз", g.chainWins, 5],
    ["team_win_5", "rare", "Крепкая команда", "Победи с командой 5 раз", g.teamWins, 5],
    ["team_win", "rare", "Дружный улей", "Победи с командой в гонке", g.teamWins, 1],
    ["chain_words_50", "rare", "Говорун", "Назови 50 слов в цепочке", g.chainWords, 50],
    ["chain_words_150", "rare", "Громкий голос", "Назови 150 слов в цепочке", g.chainWords, 150],
    ["fall_60", "rare", "Не улетит", "Поймай 60 слов за одну игру", g.fallBestWords, 60],
    ["race_finish_50", "rare", "Дальняя дорога", "Допечатай 50 гонок", g.raceFinishes, 50],
    ["fall_combo_20", "rare", "Комета", "Поймай 20 слов подряд без ошибок", g.fallBestCombo, 20],
    ["class_win", "rare", "Последний герой", "Останься последним в цепочке всем классом", g.classWins, 1],
    ["class_win_5", "legend", "Вожак стаи", "Победи в цепочке всем классом 5 раз", g.classWins, 5],
    ["chain_win_15", "legend", "Длинный змей", "Победи в цепочке 15 раз", g.chainWins, 15],
    ["chain_words_300", "legend", "Живой словарь", "Назови 300 слов в цепочке", g.chainWords, 300],
    ["race_win_10", "legend", "Гроза трассы", "Победи в 10 гонках", g.raceWins, 10],
    ["race_win_25", "legend", "Чистый бриллиант", "Победи в 25 гонках", g.raceWins, 25],
    ["fall_combo_50", "legend", "Млечный Путь", "Поймай 50 слов подряд без ошибок", g.fallBestCombo, 50],
    ["fall_100", "legend", "На орбите", "Поймай 100 слов за одну игру", g.fallBestWords, 100],
    ["fall_score", "legend", "Звезда неба", "Набери 5000 очков в падающих словах", g.fallBestScore, 5000],

    ["meme_frog_sad", "common", "Грустный лягух", "Ошибись 25 раз, когда печатаешь. Бывает, дружок", s.typingStats.totalErrors, 25],
    ["meme_frog_ok", "common", "Довольный лягух", "Пройди 3 урока подряд без ошибок", s.maxCombo, 3],
    ["meme_banana", "common", "Банан для масштаба", "Пройди 5 уроков", lessons, 5],
    ["meme_cat_cry", "common", "Кот в слезах", "Сыграй в падающие слова. Три всё равно упадут", g.fallBestWords, 1],
    ["meme_doge", "common", "Очень вау", "Напечатай 2000 букв. Много букв. Такой набор", chars, 2000],
    ["meme_wizard", "common", "Вжух!", "Пройди 10 уроков «Блокнота»", notepad[0], 10],
    ["meme_bread", "common", "Кот-батон", "Пройди 5 уроков «Мыши»", mouse[0], 5],
    ["meme_dino", "common", "Нет интернета", "Поймай 10 падающих слов. Интернет не нужен", g.fallBestWords, 10],
    ["meme_cookie", "common", "Принять печеньки", "Приходи 4 разных дня", days, 4],
    ["meme_gg", "common", "ГГ ВП", "Допечатай 5 гонок", g.raceFinishes, 5],
    ["meme_teapot", "common", "Ошибка 418: я чайник", "Почини код в 2 заданиях", fixed, 2],
    ["meme_floppy", "common", "Кнопка «Сохранить» в 3D", "Пройди урок «Сохранить работу»", done.has("np16") ? 1 : 0, 1],
    ["meme_duck", "common", "Уточка программиста", "Почини код в 3 заданиях. Не выходит? Расскажи утке", fixed, 3],
    ["meme_sloth", "common", "Мне некуда спешить", "Пройди урок за 2 минуты или дольше", records.some((ms) => ms >= 120_000) ? 1 : 0, 1],
    ["meme_blink", "rare", "Не моргай", "Пройди урок за 3 секунды", records.some((ms) => ms > 0 && ms <= 3000) ? 1 : 0, 1],
    ["meme_piano", "common", "Кот-пианист", "Напечатай 3000 букв", chars, 3000],
    ["meme_capybara", "rare", "Капибара на чилле", "Позанимайся в 3 выходных дня", weekends, 3],
    ["meme_stonks", "rare", "Стонкс", "Набери 120 букв в минуту в «Проверить скорость»", cpm, 120],
    ["meme_moai", "rare", "Каменное лицо", "Пройди 8 уроков без ошибок и без эмоций", s.maxCombo, 8],
    ["meme_fine", "rare", "Всё нормально", "Пройди урок, в котором было 20 ошибок", hardest, 20],
    ["meme_works", "rare", "У меня всё работает", "Почини код в 7 заданиях", fixed, 7],
    ["meme_brain", "rare", "Галактический мозг", "Пройди 10 уроков слепой печати", touch[0], 10],
    ["meme_potato", "rare", "Компьютер-картошка", "Печатай 30 минут", s.typingStats.totalTimeMs / 60_000, 30],
    ["meme_diamond", "rare", "Алмазы!", "Напечатай 15 000 букв", chars, 15_000],
    ["meme_rick", "rare", "Никогда не сдаюсь", "Пройди урок, в котором было 30 ошибок", hardest, 30],
    ["meme_clown", "rare", "Это не шутка", "Позанимайся 1 апреля", onDays((md) => md === "04-01"), 1],
    ["meme_frog_cool", "legend", "Чёткий лягух", "Пройди 20 уроков подряд без ошибок", s.maxCombo, 20],

    ["art_first", "common", "Первый мазок", "Закрась что-нибудь в раскраске", art.started, 1],
    ["art_stick", "common", "Приклеено!", "Приклей 5 наклеек на рисунки", art.placed, 5],
    ["art_page", "common", "В рамочку", "Закрась рисунок целиком", art.done, 1],
    ["art_colors", "rare", "Пёстрая бабочка", "Возьми 10 красок для одного рисунка", art.colors, 10],
    ["art_5", "rare", "Художник", "Закрась целиком 5 рисунков", art.done, 5],
    ["art_stick_50", "rare", "Плюшевый друг", "Приклей 50 наклеек на рисунки", art.placed, 50],
    ["art_all", "legend", "Павлин", "Закрась целиком все раскраски", art.done, ART_PAGES_TOTAL],

    ["secret_meow", "common", "Мяу", "Напиши, как говорит кошка", secret("secret_meow"), 1],
    ["secret_ribbit", "common", "Лягух под прикрытием", "Напиши, как говорит лягушка", secret("secret_ribbit"), 1],
    ["secret_goose", "rare", "Запускаем гуся", "Напиши, кто говорит «га-га-га»", secret("secret_goose"), 1],
    ["secret_thanks", "common", "Волшебное слово", "Скажи клавиатуре, что ей приятно услышать", secret("secret_thanks"), 1],
    ["secret_qwerty", "common", "Шесть соседей", "Напечатай первые 6 букв верхнего ряда", secret("secret_qwerty"), 1],
    ["secret_magic", "rare", "Абракадабра", "Произнеси заклинание фокусника", secret("secret_magic"), 1],
    ["secret_tickle", "common", "Щекотно!", "Кто живёт в углу урока и боится щекотки?", secret("secret_tickle"), 1],
    ["secret_night", "common", "Свет, тьма, свет", "Поиграй с выключателем темы", secret("secret_night"), 1],
    ["secret_404", "rare", "Потеряшка", "Зайди туда, где страницы нет", secret("secret_404"), 1],
    ["secret_konami", "legend", "Чит-код", "Вверх, вверх, вниз, вниз. Дальше влево и вправо, два раза", secret("secret_konami"), 1],
  ];

  // Приклеенная наклейка остаётся навсегда, даже если в курсе прибавятся уроки
  const seen = new Set(s.seenStickers);
  const list = rows.map(([id, rank, title, how, value, goal]): Sticker => {
    const unlocked = seen.has(id) || value >= goal;
    return { id, page: pageOf(id), rank, title, how, goal, unlocked, value: unlocked ? goal : Math.floor(value) };
  });
  // Считаем по обычным наклейкам, чтобы одна не открывала другую по цепочке
  const count = list.filter((x) => x.unlocked).length;
  for (const [id, after, rank, title, goal] of COLLECTORS) {
    const unlocked = seen.has(id) || count >= goal;
    list.splice(list.findIndex((x) => x.id === after) + 1, 0, {
      id,
      page: pageOf(id),
      rank,
      title,
      how: `Собери ${goal} наклеек`,
      goal,
      unlocked,
      value: unlocked ? goal : count,
    });
  }
  return list;
}

/** Полученные, но ещё не показанные ребёнку. */
export function freshStickers(s: StickerSource): Sticker[] {
  const seen = new Set(s.seenStickers);
  return computeStickers(s).filter((x) => x.unlocked && !seen.has(x.id));
}
