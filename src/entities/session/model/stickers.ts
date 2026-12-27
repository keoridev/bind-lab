import { countMainCompleted, LEVELS_BY_TOPIC, TOTAL_ALL_LEVELS } from "@/entities/level";
import { artCounts } from "./artbook";
import type { SessionState } from "./store";
import { computeStreakStats } from "./streak";

export type StickerPage = "lessons" | "streak" | "speed" | "games" | "memes" | "refs" | "art" | "secret";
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
  { id: "refs", title: "Отсылки" },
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
  ["collector_150", "collector_100", "legend", "Сундук сокровищ", 150],
  ["collector_200", "collector_150", "legend", "Корона собирателя", 200],
  ["collector_250", "collector_200", "legend", "Вся карта открыта", 250],
  ["meme_frog_gold", "meme_frog_cool", "legend", "Редчайший лягух", 60],
];
const ART_PAGES_TOTAL = 18;

/** Занятие в новогодние дни: с 20 декабря по 10 января. */
function isNewYearDate(date: string): boolean {
  const md = date.slice(5);
  return md >= "12-20" || md <= "01-10";
}

function pageOf(id: string): StickerPage {
  if (/^(streak|day|new_year)/.test(id)) return "streak";
  if (/^(speed|chars)/.test(id)) return "speed";
  if (id.startsWith("meme")) return "memes";
  if (id.startsWith("ref")) return "refs";
  if (id.startsWith("art")) return "art";
  if (id.startsWith("secret")) return "secret";
  if (/^(race|team|chain|class|fall|back)/.test(id)) return "games";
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
  const touchpad = part(LEVELS_BY_TOPIC.touchpad);
  const letters = part(keys)[0];
  const errors = s.typingStats.totalErrors;
  const minutes = s.typingStats.totalTimeMs / 60_000;
  const wins = g.raceWins + g.teamWins + g.chainWins + g.classWins;
  const passed = (id: string) => (done.has(id) ? 1 : 0);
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
    ["touch_15", "rare", "Барабанщик", "Пройди 15 уроков слепой печати", touch[0], 15],
    ["lessons_10", "common", "Поехали!", "Пройди 10 уроков", lessons, 10],
    ["combo_5", "common", "Точно в цель", "Пройди 5 уроков подряд без ошибок", s.maxCombo, 5],
    ["combo_10", "common", "Меткий лучник", "Пройди 10 уроков подряд без ошибок", s.maxCombo, 10],
    ["lessons_20", "common", "Тяну как трактор", "Пройди 20 уроков", lessons, 20],
    ["records_10", "common", "Время пошло", "Поставь рекорд времени на 10 уровнях", records.length, 10],
    ["persist", "rare", "Упорная черепаха", `Пройди урок, в котором было ${PERSIST_MISTAKES} ошибок`, hardest, PERSIST_MISTAKES],
    ["lessons_30", "rare", "На всех парах", "Пройди 30 уроков", lessons, 30],
    ["combo_15", "rare", "Глаз орла", "Пройди 15 уроков подряд без ошибок", s.maxCombo, 15],
    ["combo_25", "legend", "Железные нервы", "Пройди 25 уроков подряд без ошибок", s.maxCombo, 25],
    ["combo_30", "legend", "Тень ниндзя", "Пройди 30 уроков подряд без ошибок", s.maxCombo, 30],
    ["lessons_45", "rare", "Выше крыш", "Пройди 45 уроков", lessons, 45],
    ["lessons_50", "rare", "Полный вперёд", "Пройди 50 уроков", lessons, 50],
    ["half", "rare", "Экватор", "Пройди половину всех уроков", lessons, Math.ceil(TOTAL_ALL_LEVELS / 2)],
    ["records_30", "rare", "Хранитель времени", "Поставь рекорд времени на 30 уровнях", records.length, 30],
    ["records_50", "legend", "Клетчатый флаг", "Поставь рекорд времени на 50 уровнях", records.length, 50],
    ["mouse_master", "rare", "Друг мышки", "Пройди весь раздел «Мышь»", ...mouse],
    ["touchpad_master", "rare", "Ловкий осьминог", "Пройди весь раздел «Тачпад»", ...part(LEVELS_BY_TOPIC.touchpad)],
    ["notepad_master", "rare", "Острый карандаш", "Пройди весь раздел «Блокнот»", ...notepad],
    ["keys_master", "rare", "Мастер клавиш", "Пройди все уроки про клавиши", ...part(keys)],
    ["fix_5", "rare", "Охота на жуков", "Почини код в 5 заданиях", fixed, 5],
    ["fix_10", "rare", "Паутина кода", "Почини код в 10 заданиях", fixed, 10],
    ["fix_15", "rare", "Свой чемоданчик", "Почини код в 15 заданиях", fixed, 15],
    ["fix_20", "rare", "Робот-ремонтник", "Почини код в 20 заданиях", fixed, 20],
    ["touch_all", "rare", "Скрипач", "Пройди все уроки слепой печати", ...touch],
    ["lessons_60", "rare", "Выше облаков", "Пройди 60 уроков", lessons, 60],
    ["lessons_75", "rare", "Контакт есть", "Пройди 75 уроков", lessons, 75],
    ["lessons_85", "legend", "Финишная прямая", "Пройди 85 уроков", lessons, 85],
    ["all_course", "legend", "Выпускник BindLab", `Пройди все уроки, их ${TOTAL_ALL_LEVELS}`, lessons, TOTAL_ALL_LEVELS],

    ["streak_3", "common", "Огонёк", "Занимайся 3 дня подряд", bestStreak, 3],
    ["day_weekend", "common", "Выходные с пользой", "Позанимайся в субботу или воскресенье", weekends, 1],
    ["day_monday", "common", "С понедельника!", "Позанимайся в 3 понедельника", onDays((_, d) => d.getDay() === 1), 3],
    ["days_2", "common", "Росток", "Приходи 2 разных дня", days, 2],
    ["streak_5", "common", "Подсолнух", "Занимайся 5 дней подряд", bestStreak, 5],
    ["days_10", "common", "Уже подрастает", "Приходи 10 разных дней", days, 10],
    ["new_year", "common", "Новогодний снеговик", "Пройди урок в новогодние дни", s.activityDates.filter(isNewYearDate).length, 1],
    ["streak_7", "rare", "Неделя подряд", "Занимайся 7 дней подряд", bestStreak, 7],
    ["streak_10", "rare", "Поход на 10 дней", "Занимайся 10 дней подряд", bestStreak, 10],
    ["streak_14", "rare", "Вулкан", "Занимайся 14 дней подряд", bestStreak, 14],
    ["streak_21", "rare", "Большой кит", "Занимайся 21 день подряд", bestStreak, 21],
    ["days_30", "rare", "Целое дерево", "Приходи 30 разных дней", days, 30],
    ["days_45", "rare", "Мост построен", "Приходи 45 разных дней", days, 45],
    ["days_60", "rare", "Свой край", "Приходи 60 разных дней", days, 60],
    ["days_75", "legend", "На века", "Приходи 75 разных дней", days, 75],
    ["streak_30", "legend", "Дракон", "Занимайся 30 дней подряд", bestStreak, 30],
    ["streak_40", "legend", "Царь зверей", "Занимайся 40 дней подряд", bestStreak, 40],
    ["streak_50", "legend", "Мамонт", "Занимайся 50 дней подряд", bestStreak, 50],
    ["streak_100", "legend", "Вершина", "Занимайся 100 дней подряд", bestStreak, 100],
    ["days_100", "legend", "Свой замок", "Приходи 100 разных дней", days, 100],
    ["day_jan1", "rare", "Первый в году", "Позанимайся 1 января", onDays((md) => md === "01-01"), 1],
    ["day_dec31", "rare", "Под бой часов", "Позанимайся 31 декабря", onDays((md) => md === "12-31"), 1],
    ["day_march", "common", "Весна пришла", "Позанимайся в первую неделю марта", onDays((md) => md >= "03-01" && md <= "03-07"), 1],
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
    ["speed_350", "legend", "Скорый поезд", "Набери 350 букв в минуту в «Проверить скорость»", cpm, 350],
    ["speed_400", "legend", "Болид", "Набери 400 букв в минуту в «Проверить скорость»", cpm, 400],
    ["chars_50000", "legend", "Планета букв", "Напечатай 50 000 букв", chars, 50_000],
    ["chars_75000", "legend", "Свежая газета", "Напечатай 75 000 букв", chars, 75_000],
    ["chars_100000", "legend", "Динозавр букв", "Напечатай 100 000 букв", chars, 100_000],
    ["speed_hours", "rare", "Время пролетело", "Проведи за печатью 2 часа", minutes, 120],

    ["race_finish", "common", "На финише", "Допечатай гонку до конца", g.raceFinishes, 1],
    ["race_win", "common", "Первая победа", "Приди первым в гонке", g.raceWins, 1],
    ["race_win_3", "common", "Медаль", "Победи в 3 гонках", g.raceWins, 3],
    ["race_finish_10", "common", "Стёртые подошвы", "Допечатай 10 гонок", g.raceFinishes, 10],
    ["back_1", "common", "Снова на связи", "Вернись в игру после обрыва связи", g.comebacks, 1],
    ["back_5", "rare", "Бумеранг", "Вернись в игру после обрыва связи 5 раз", g.comebacks, 5],
    ["fall_15", "common", "Под зонтиком", "Поймай 15 слов за одну игру", g.fallBestWords, 15],
    ["fall_combo_10", "common", "Жонглёр", "Поймай 10 слов подряд без ошибок", g.fallBestCombo, 10],
    ["fall_score_1", "common", "Воздушный змей", "Набери 1000 очков в падающих словах", g.fallBestScore, 1000],
    ["fall_30", "common", "Мягкая посадка", "Поймай 30 слов за одну игру", g.fallBestWords, 30],
    ["chain_win", "common", "Крепкое звено", "Победи в цепочке слов", g.chainWins, 1],
    ["chain_win_5", "rare", "Цепная реакция", "Победи в цепочке 5 раз", g.chainWins, 5],
    ["team_win_5", "rare", "Крепкая команда", "Победи с командой 5 раз", g.teamWins, 5],
    ["team_win_15", "legend", "Не разлей вода", "Победи с командой 15 раз", g.teamWins, 15],
    ["team_win", "rare", "Дружный улей", "Победи с командой в гонке", g.teamWins, 1],
    ["chain_words_50", "rare", "Говорун", "Назови 50 слов в цепочке", g.chainWords, 50],
    ["chain_words_150", "rare", "Громкий голос", "Назови 150 слов в цепочке", g.chainWords, 150],
    ["fall_60", "rare", "Не улетит", "Поймай 60 слов за одну игру", g.fallBestWords, 60],
    ["race_finish_50", "rare", "Дальняя дорога", "Допечатай 50 гонок", g.raceFinishes, 50],
    ["race_finish_100", "legend", "Сто финишей", "Допечатай 100 гонок", g.raceFinishes, 100],
    ["fall_combo_20", "rare", "Комета", "Поймай 20 слов подряд без ошибок", g.fallBestCombo, 20],
    ["class_win", "rare", "Последний герой", "Останься последним в цепочке всем классом", g.classWins, 1],
    ["class_win_5", "legend", "Вожак стаи", "Победи в цепочке всем классом 5 раз", g.classWins, 5],
    ["class_win_15", "legend", "Повелитель слов", "Победи в цепочке всем классом 15 раз", g.classWins, 15],
    ["chain_win_15", "legend", "Длинный змей", "Победи в цепочке 15 раз", g.chainWins, 15],
    ["chain_win_30", "legend", "Цепочка в крови", "Победи в цепочке 30 раз", g.chainWins, 30],
    ["chain_words_300", "legend", "Живой словарь", "Назови 300 слов в цепочке", g.chainWords, 300],
    ["chain_words_600", "legend", "Летописец", "Назови 600 слов в цепочке", g.chainWords, 600],
    ["race_win_10", "legend", "Гроза трассы", "Победи в 10 гонках", g.raceWins, 10],
    ["race_win_25", "legend", "Чистый бриллиант", "Победи в 25 гонках", g.raceWins, 25],
    ["race_win_50", "legend", "Золото мира", "Победи в 50 гонках", g.raceWins, 50],
    ["fall_combo_50", "legend", "Млечный Путь", "Поймай 50 слов подряд без ошибок", g.fallBestCombo, 50],
    ["fall_100", "legend", "На орбите", "Поймай 100 слов за одну игру", g.fallBestWords, 100],
    ["fall_130", "legend", "Парашютист", "Поймай 130 слов за одну игру", g.fallBestWords, 130],
    ["fall_score", "legend", "Звезда неба", "Набери 5000 очков в падающих словах", g.fallBestScore, 5000],
    ["fall_score_10", "legend", "Извержение очков", "Набери 10 000 очков в падающих словах", g.fallBestScore, 10_000],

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
    ["meme_floppy", "common", "Кнопка «Сохранить» в 3D", "Пройди урок «Сохранить работу»", passed("np16"), 1],
    ["meme_duck", "common", "Уточка программиста", "Почини код в 3 заданиях. Не выходит? Расскажи утке", fixed, 3],
    ["meme_sloth", "common", "Мне некуда спешить", "Пройди урок за 2 минуты или дольше", records.some((ms) => ms >= 120_000) ? 1 : 0, 1],
    ["meme_not_stonks", "common", "Не стонкс", "Ошибись 10 раз. Дальше только вверх", errors, 10],
    ["meme_facepalm", "common", "Рука-лицо", "Пройди урок, в котором было 5 ошибок", hardest, 5],
    ["meme_medved", "common", "Превед!", "Приходи 3 разных дня", days, 3],
    ["meme_dust", "common", "Пухосос", "Пройди 4 урока подряд без ошибок. Чистота!", s.maxCombo, 4],
    ["meme_box", "common", "Влез, значит моё", "Пройди 5 уроков «Блокнота»", notepad[0], 5],
    ["meme_liquid", "common", "Кот жидкий", "Пройди 3 урока «Тачпада»", touchpad[0], 3],
    ["meme_coffee", "common", "Кофе-балерина", "Пройди 3 урока слепой печати", touch[0], 3],
    ["meme_shark", "common", "Акула в кроссовках", "Допечатай 3 гонки", g.raceFinishes, 3],
    ["meme_crocoplane", "common", "Крокодилолёт", "Победи в 2 гонках", g.raceWins, 2],
    ["meme_elecactus", "common", "Слонокактус", "Поймай 25 слов за одну игру", g.fallBestWords, 25],
    ["meme_cheremsha", "common", "Черемша", "Приходи 7 разных дней. Тихо, не спеша", days, 7],
    ["meme_sobachka", "common", "Вот такие дела, собачка", "Проведи за печатью 10 минут", minutes, 10],
    ["meme_why", "common", "Можно, а зачем?", "Поставь рекорд времени на 5 уровнях", records.length, 5],
    ["meme_kolobok", "common", "Колобок", "Пройди 12 уроков. От дедушки ушёл, от уроков не уйдёт", lessons, 12],
    ["meme_backrooms", "common", "Бекрумс", "Пройди 25 уроков. А двери всё не кончаются", lessons, 25],
    ["meme_shlep", "common", "Гусь-хулиган", "Пройди 8 уроков. Он украл звонок, перемены не будет", lessons, 8],
    ["meme_dropped", "common", "Мы там всё уронили", "Поймай 20 слов за одну игру. Остальное уронили коты", g.fallBestWords, 20],
    ["meme_longcat", "common", "Длиннокот", "Напечатай 4000 букв. Он до-о-олгий", chars, 4000],
    ["meme_rainbow_cat", "common", "Радужный кот", "Занимайся 4 дня подряд", bestStreak, 4],
    ["meme_banana_cat", "common", "Бананакот", "Ошибись 50 раз. Он всё понимает", errors, 50],
    ["meme_table", "common", "Кот и салат", "Назови 10 слов в цепочке", g.chainWords, 10],
    ["meme_happy_cat", "common", "Хэппи-хэппи-хэппи", "Пройди 7 уроков подряд без ошибок", s.maxCombo, 7],
    ["meme_chipmunk", "common", "Драматичный бурундук", "Закончи «Проверить скорость». Ту-ду-дум!", tests.length, 1],
    ["meme_pigeon", "common", "Это голубь?", "Проверь скорость в 2 разных режимах", tests.length, 2],
    ["meme_nerd", "common", "Вообще-то…", "Назови 25 слов в цепочке", g.chainWords, 25],
    ["meme_turn", "common", "Вот это поворот!", "Победи в цепочке 2 раза", g.chainWins, 2],
    ["meme_dumpling", "common", "Пельмень", "Пройди 18 уроков. Пельмень тобой гордится", lessons, 18],
    ["meme_frog_tea", "common", "Лягух и чай", "Позанимайся в 2 выходных дня", weekends, 2],
    ["meme_frog_wheel", "common", "О, вот и он!", "Допечатай 7 гонок. Лягух уже едет", g.raceFinishes, 7],
    ["meme_parrot", "common", "Попугай на вечеринке", "Победи в играх 5 раз", wins, 5],
    ["meme_piano", "common", "Кот-пианист", "Напечатай 3000 букв", chars, 3000],
    ["meme_five_min", "common", "Ещё пять минуточек", "Проведи за печатью 5 минут", minutes, 5],
    ["meme_bags", "common", "Пакет с пакетами", "Пройди 6 уроков. Пригодятся", lessons, 6],
    ["meme_homework", "common", "Собака съела домашку", "Ошибись 40 раз. Это всё собака", errors, 40],
    ["meme_cucumber", "common", "Кот и огурец", "Пройди урок, в котором было 3 ошибки", hardest, 3],
    ["meme_scream", "common", "Кот в пять утра", "Приходи 5 разных дней. Миска пустая!", days, 5],
    ["meme_raccoon", "common", "Енот и чужая печенька", "Поймай 8 слов подряд без ошибок", g.fallBestCombo, 8],
    ["meme_sock", "common", "Где второй носок?", "Пройди 4 урока «Мыши»", mouse[0], 4],
    ["meme_wifi", "common", "Вайфай живёт за шкафом", "Допечатай 4 гонки", g.raceFinishes, 4],
    ["meme_tangerine", "common", "Ещё один и всё", "Пройди 14 уроков. Мандаринов тоже", lessons, 14],
    ["meme_horse", "common", "Лошадь, часть вторая", "Закрась целиком 2 рисунка", art.done, 2],
    ["meme_pizza", "common", "Ананас на пицце", "Проверь скорость в 4 разных режимах", tests.length, 4],
    ["meme_potato_couch", "common", "Диванная картошка", "Позанимайся в 4 выходных дня", weekends, 4],
    ["meme_grandma", "common", "Бабушка сказала: худенький", "Приходи 8 разных дней. Добавки?", days, 8],
    ["meme_carpet", "common", "Ковёр на стене", "Проведи за печатью 20 минут", minutes, 20],
    ["meme_blink", "rare", "Не моргай", "Пройди урок за 3 секунды", records.some((ms) => ms > 0 && ms <= 3000) ? 1 : 0, 1],
    ["meme_capybara", "rare", "Капибара на чилле", "Позанимайся в 3 выходных дня", weekends, 3],
    ["meme_stonks", "rare", "Стонкс", "Набери 120 букв в минуту в «Проверить скорость»", cpm, 120],
    ["meme_moai", "rare", "Каменное лицо", "Пройди 8 уроков без ошибок и без эмоций", s.maxCombo, 8],
    ["meme_fine", "rare", "Всё нормально", "Пройди урок, в котором было 20 ошибок", hardest, 20],
    ["meme_works", "rare", "У меня всё работает", "Почини код в 7 заданиях", fixed, 7],
    ["meme_brain", "rare", "Галактический мозг", "Пройди 10 уроков слепой печати", touch[0], 10],
    ["meme_potato", "rare", "Компьютер-картошка", "Проведи за печатью 30 минут", minutes, 30],
    ["meme_diamond", "rare", "Алмазы!", "Напечатай 15 000 букв", chars, 15_000],
    ["meme_rick", "rare", "Никогда не сдаюсь", "Пройди урок, в котором было 30 ошибок", hardest, 30],
    ["meme_clown", "rare", "Это не шутка", "Позанимайся 1 апреля", onDays((md) => md === "04-01"), 1],
    ["meme_beaver", "rare", "Бобёр!", "Пройди 40 уроков. Трудишься, как он", lessons, 40],
    ["meme_penguin", "rare", "Пингвин идёт в горы", "Пройди урок, в котором было 15 ошибок", hardest, 15],
    ["meme_hamster_sad", "rare", "Грустный хомяк", "Ошибись 100 раз. Скрипка уже играет", errors, 100],
    ["meme_frog_rage", "rare", "Злой лягух", "Ошибись 300 раз. Выдохни", errors, 300],
    ["meme_frog_many", "rare", "Лягухи всех цветов", "Возьми 7 красок для одного рисунка", art.colors, 7],
    ["meme_floppa", "rare", "Большой Шлёпа", "Поймай 40 слов за одну игру", g.fallBestWords, 40],
    ["meme_crab", "rare", "Крабы танцуют", "Победи в играх 10 раз", wins, 10],
    ["meme_aura", "rare", "Плюс тысяча ауры", "Пройди 12 уроков подряд без ошибок", s.maxCombo, 12],
    ["meme_skeleton", "rare", "Всё ещё жду", "Приходи 15 разных дней", days, 15],
    ["meme_snail", "rare", "Турбоулитка", "Набери 135 букв в минуту в «Проверить скорость»", cpm, 135],
    ["meme_calm", "rare", "Просто спокойный пёс", "Пройди 14 уроков подряд без ошибок", s.maxCombo, 14],
    ["meme_salad", "rare", "Не трогай, это на Новый год", "Позанимайся в 5 новогодних дней", s.activityDates.filter(isNewYearDate).length, 5],
    ["meme_llama", "rare", "Лама видит всё", "Напечатай 12 000 букв", chars, 12_000],
    ["meme_fish", "rare", "Рыба надулась", "Ошибись 200 раз", errors, 200],
    ["meme_spoon", "rare", "Горшочек, не вари!", "Поймай 50 слов за одну игру", g.fallBestWords, 50],
    ["meme_cat_boss", "rare", "Кот на работе", "Проведи за печатью 45 минут", minutes, 45],
    ["meme_frog_cool", "legend", "Чёткий лягух", "Пройди 20 уроков подряд без ошибок", s.maxCombo, 20],
    ["meme_gorilla", "legend", "Горилла против сотни", "Победи в играх 40 раз", wins, 40],

    ["ref_hello", "common", "Привет, мир!", "Напечатай 500 букв", chars, 500],
    ["ref_buttons", "common", "Две кнопки", "Пройди 2 урока «Мыши». Какую нажать?", mouse[0], 2],
    ["ref_copy", "common", "Ctrl + C, Ctrl + V", "Пройди урок «Копирование из источника»", passed("np3"), 1],
    ["ref_undo", "common", "Вот бы так в жизни", "Пройди урок про Ctrl + Z", passed("np5"), 1],
    ["ref_owl", "common", "Письмо с совой", "Пройди 3 урока «Блокнота»", notepad[0], 3],
    ["ref_waka", "common", "Вака-вака", "Поймай 5 слов подряд без ошибок", g.fallBestCombo, 5],
    ["ref_sus", "common", "Кто-то тут предатель", "Назови 5 слов в цепочке", g.chainWords, 5],
    ["ref_anykey", "common", "Где кнопка «Любая»?", "Пройди 5 уроков на клавиши", letters, 5],
    ["ref_caps", "common", "ПОЧЕМУ ТЫ КРИЧИШЬ", "Пройди 10 уроков на клавиши", letters, 10],
    ["ref_feature", "common", "Это не баг, это фича", "Почини код в 4 заданиях", fixed, 4],
    ["ref_reboot", "common", "Выключи и включи", "Почини код в 6 заданиях", fixed, 6],
    ["ref_typing", "common", "Кто-то печатает…", "Напечатай 2500 букв", chars, 2500],
    ["ref_bsod", "common", "Синий экран", "Пройди 8 уроков «Блокнота»", notepad[0], 8],
    ["ref_wizard", "common", "Ты не пройдёшь!", "Пройди урок, в котором было 8 ошибок", hardest, 8],
    ["ref_cake", "common", "Торт — это ложь", "Пройди 15 уроков. Торт обещали", lessons, 15],
    ["ref_dig", "common", "Не копай под себя", "Пройди 22 урока", lessons, 22],
    ["ref_gems", "common", "Три в ряд", "Поймай 35 слов за одну игру", g.fallBestWords, 35],
    ["ref_blocks", "common", "Где длинная палка?", "Набери 2000 очков в падающих словах", g.fallBestScore, 2000],
    ["ref_snake", "common", "Змейка на кнопочном", "Назови 35 слов в цепочке", g.chainWords, 35],
    ["ref_ufo", "common", "Истина где-то рядом", "Победи в цепочке 3 раза", g.chainWins, 3],
    ["ref_fog", "common", "Ёжик заблудился", "Приходи 12 разных дней", days, 12],
    ["ref_password", "common", "Самый надёжный пароль", "Напечатай 1234 буквы", chars, 1234],
    ["ref_clip", "common", "Кажется, ты пишешь письмо", "Пройди 6 уроков «Блокнота»", notepad[0], 6],
    ["ref_dolls", "common", "Рекурсия: смотри «Рекурсия»", "Почини код в 8 заданиях", fixed, 8],
    ["ref_turnip", "common", "Тянут-потянут", "Пройди 16 уроков", lessons, 16],
    ["ref_sandwich", "common", "Неправильно бутерброд ешь", "Приходи 6 разных дней", days, 6],
    ["ref_oranges", "common", "Ящик с апельсинами", "Приходи 9 разных дней", days, 9],
    ["ref_croc", "common", "Прохожие по лужам", "Назови 15 слов в цепочке", g.chainWords, 15],
    ["ref_wolf", "common", "Ну, погоди!", "Допечатай 12 гонок", g.raceFinishes, 12],
    ["ref_giraffe", "common", "Жираф большой, ему видней", "Пройди 28 уроков", lessons, 28],
    ["ref_green", "common", "Тссс… бум!", "Поймай 45 слов за одну игру", g.fallBestWords, 45],
    ["ref_cat_keys", "rare", "ывапролдж", "Напечатай 7000 букв. Кот помогал", chars, 7000],
    ["ref_castle", "rare", "Принцесса в другом замке", "Пройди 35 уроков", lessons, 35],
    ["ref_42", "rare", "Ответ на всё", "Пройди 42 урока", lessons, 42],
    ["ref_semicolon", "rare", "Потерянная точка с запятой", "Почини код в 9 заданиях", fixed, 9],
    ["ref_robot", "rare", "Я не робот", "Почини код в 13 заданиях", fixed, 13],
    ["ref_fin", "rare", "Ту-дум… ту-дум…", "Допечатай 15 гонок. Она всё ближе", g.raceFinishes, 15],
    ["ref_fast_hedgehog", "rare", "Быстрый ёжик", "Набери 180 букв в минуту в «Проверить скорость»", cpm, 180],
    ["ref_houston", "rare", "Хьюстон, у нас проблемы", "Пройди урок, в котором было 25 ошибок", hardest, 25],
    ["ref_battery", "rare", "Остался 1 %", "Проведи за печатью 60 минут", minutes, 60],
    ["ref_printer", "rare", "Принтер чует страх", "Пройди 20 уроков «Блокнота»", notepad[0], 20],
    ["ref_tree", "rare", "Просто дерево", "Приходи 25 разных дней", days, 25],
    ["ref_loading", "rare", "Загрузка: 99 %", "Напечатай 9900 букв", chars, 9900],
    ["ref_update", "rare", "Не выключайте компьютер", "Проведи за печатью 75 минут", minutes, 75],
    ["ref_ghosts", "rare", "Кого же вызвать?", "Почини код в 11 заданиях", fixed, 11],
    ["ref_platform", "rare", "Между девятой и десятой", "Занимайся 9 дней подряд", bestStreak, 9],
    ["ref_hat", "rare", "Шляпа думает", "Победи с командой 3 раза", g.teamWins, 3],
    ["ref_shell", "rare", "Синий панцирь", "Победи в 5 гонках. Берегись сзади!", g.raceWins, 5],
    ["ref_house", "rare", "Приключения где-то там", "Пройди 55 уроков", lessons, 55],
    ["ref_dino_door", "rare", "Он умеет открывать двери", "Приходи 20 разных дней", days, 20],
    ["ref_booth", "rare", "Внутри больше, чем снаружи", "Пройди 65 уроков", lessons, 65],
    ["ref_ring", "legend", "Моя прелесть", "Пройди 18 уроков подряд без ошибок", s.maxCombo, 18],
    ["ref_car", "legend", "Дороги? Они не нужны", "Победи в 20 гонках", g.raceWins, 20],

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
    ["secret_67", "rare", "Сикс-севен", "Две цифры, от которых устали все учителя", secret("secret_67"), 1],
    ["secret_cheremsha", "common", "Для здоровья малыша", "Тихо, не спеша… Напиши, что дальше", secret("secret_cheremsha"), 1],
    ["secret_shark", "rare", "Кроссовки для акулы", "Что поёт акула в кроссовках?", secret("secret_shark"), 1],
    ["secret_beaver", "common", "Кто грыз бревно?", "Напиши, кто строит плотину", secret("secret_beaver"), 1],
    ["secret_crab", "common", "Бочком-бочком", "Напиши, кто ходит боком", secret("secret_crab"), 1],
    ["secret_cats", "rare", "Дождь из котиков", "Хочешь котиков? Так и напиши", secret("secret_cats"), 1],
    ["secret_matrix", "legend", "Белый кролик", "Красная или синяя? Напиши название этого фильма", secret("secret_matrix"), 1],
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
