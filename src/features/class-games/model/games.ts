export const CLASS_GAMES = ["tree", "words", "snow", "typo", "keys", "snowman"] as const;
export type ClassGameId = (typeof CLASS_GAMES)[number];

export interface ClassGameMeta {
  id: ClassGameId;
  title: string;
  /** Одной строкой: что тут делают. */
  short: string;
  /** Что делать, по порядку. */
  steps: readonly [string, string, string];
  seconds: number;
  /** Адрес картинки. */
  picture: string;
  /** Чем считаем: формы для 1, 2 и 5. */
  unit: readonly [string, string, string];
}

export const CLASS_GAME_META: Record<ClassGameId, ClassGameMeta> = {
  tree: {
    id: "tree",
    title: "Наряди ёлку",
    short: "Одно слово, и на ёлке новая игрушка",
    steps: [
      "Печатай слово, которое видишь.",
      "Одно слово вешает на ёлку одну игрушку. Ёлка у всех общая.",
      "Наряди её целиком, пока не вышло время. Классом побеждаете все вместе.",
    ],
    seconds: 120,
    picture: "/pictures/tree.svg",
    unit: ["игрушка", "игрушки", "игрушек"],
  },
  words: {
    id: "words",
    title: "Слова из слова",
    short: "Собирай короткие слова из букв длинного",
    steps: [
      "Дано длинное слово, у всех одинаковое.",
      "Составляй из его букв другие слова и жми Enter.",
      "Чем длиннее слово, тем больше очков.",
    ],
    seconds: 120,
    picture: "/stickers/ref_dolls.svg",
    unit: ["очко", "очка", "очков"],
  },
  snow: {
    id: "snow",
    title: "Поймай снежинку",
    short: "Щёлкай, открывай и перетаскивай мышкой",
    steps: [
      "По снежинке щёлкни один раз. Это 1 очко.",
      "По подарку щёлкни два раза подряд. Это 2 очка.",
      "Шарик перетащи в мешок. Это 3 очка.",
    ],
    seconds: 60,
    picture: "/stickers/mouse_master.svg",
    unit: ["очко", "очка", "очков"],
  },
  typo: {
    id: "typo",
    title: "Найди опечатку",
    short: "Исправляй слова с ошибкой",
    steps: [
      "На экране слово с ошибкой.",
      "Напечатай его правильно.",
      "Не знаешь, жми «Пропустить»: покажем ответ.",
    ],
    seconds: 60,
    picture: "/stickers/ref_semicolon.svg",
    unit: ["слово", "слова", "слов"],
  },
  keys: {
    id: "keys",
    title: "Горячие клавиши",
    short: "Успей нажать нужные клавиши",
    steps: [
      "На экране задание, например «Скопируй».",
      "Нажми нужные клавиши: Ctrl и букву вместе.",
      "Забудешь, подожди немного: появится подсказка.",
    ],
    seconds: 60,
    picture: "/pictures/keys.svg",
    unit: ["задание", "задания", "заданий"],
  },
  snowman: {
    id: "snowman",
    title: "Снеговик тает",
    short: "Угадай слово по буквам, пока снеговик цел",
    steps: [
      "Прочитай подсказку и называй буквы.",
      "Нет такой буквы, и снеговик подтаивает.",
      "Шесть ошибок, и он растаял. Дальше новое слово.",
    ],
    seconds: 120,
    picture: "/stickers/new_year.svg",
    unit: ["слово", "слова", "слов"],
  },
};

export const isClassGame = (id: unknown): id is ClassGameId => CLASS_GAMES.includes(id as ClassGameId);

/** «1 очко», «3 очка», «12 очков». */
export function countLabel(n: number, [one, few, many]: readonly [string, string, string]): string {
  const tens = n % 100;
  const last = n % 10;
  if (tens >= 11 && tens <= 14) return `${n} ${many}`;
  return `${n} ${last === 1 ? one : last >= 2 && last <= 4 ? few : many}`;
}

/** Ёлку должны успевать и те, кто печатает медленно: 6 слов в минуту на каждого. */
const TOYS_PER_PLAYER = 12;
export const treeGoal = (players: number): number => Math.max(1, players) * TOYS_PER_PLAYER;
