export type TypingLayout = "RU" | "EN";

export type FingerId =
  | "lp"
  | "lr"
  | "lm"
  | "li"
  | "thumb"
  | "ri"
  | "rm"
  | "rr"
  | "rp";

export interface FingerMeta {
  label: string;
  /** «левым указательным» — для фраз «нажми … » */
  instrumental: string;
  hand: "left" | "right" | "thumb";
  /** CSS-переменная цвета пальца (рисунок рук) */
  colorVar: string;
  zoneClass: string;
  dotClass: string;
  /** Следующая клавиша: насыщенный цвет пальца */
  targetClass: string;
}

export const FINGER_META: Record<FingerId, FingerMeta> = {
  lp: {
    label: "Левый мизинец",
    instrumental: "левым мизинцем",
    hand: "left",
    colorVar: "--bl-finger-lp",
    zoneClass: "border-finger-lp/70 bg-finger-lp/25 text-text-primary",
    dotClass: "bg-finger-lp",
    targetClass: "border-finger-lp bg-finger-lp/60 ring-finger-lp/60",
  },
  lr: {
    label: "Левый безымянный",
    instrumental: "левым безымянным",
    hand: "left",
    colorVar: "--bl-finger-lr",
    zoneClass: "border-finger-lr/70 bg-finger-lr/25 text-text-primary",
    dotClass: "bg-finger-lr",
    targetClass: "border-finger-lr bg-finger-lr/60 ring-finger-lr/60",
  },
  lm: {
    label: "Левый средний",
    instrumental: "левым средним",
    hand: "left",
    colorVar: "--bl-finger-lm",
    zoneClass: "border-finger-lm/70 bg-finger-lm/25 text-text-primary",
    dotClass: "bg-finger-lm",
    targetClass: "border-finger-lm bg-finger-lm/60 ring-finger-lm/60",
  },
  li: {
    label: "Левый указательный",
    instrumental: "левым указательным",
    hand: "left",
    colorVar: "--bl-finger-li",
    zoneClass: "border-finger-li/70 bg-finger-li/25 text-text-primary",
    dotClass: "bg-finger-li",
    targetClass: "border-finger-li bg-finger-li/60 ring-finger-li/60",
  },
  thumb: {
    label: "Большой палец",
    instrumental: "большим пальцем",
    hand: "thumb",
    colorVar: "--bl-finger-thumb",
    zoneClass: "border-finger-thumb/70 bg-finger-thumb/25 text-text-primary",
    dotClass: "bg-finger-thumb",
    targetClass: "border-finger-thumb bg-finger-thumb/60 ring-finger-thumb/60",
  },
  ri: {
    label: "Правый указательный",
    instrumental: "правым указательным",
    hand: "right",
    colorVar: "--bl-finger-ri",
    zoneClass: "border-finger-ri/70 bg-finger-ri/25 text-text-primary",
    dotClass: "bg-finger-ri",
    targetClass: "border-finger-ri bg-finger-ri/60 ring-finger-ri/60",
  },
  rm: {
    label: "Правый средний",
    instrumental: "правым средним",
    hand: "right",
    colorVar: "--bl-finger-rm",
    zoneClass: "border-finger-rm/70 bg-finger-rm/25 text-text-primary",
    dotClass: "bg-finger-rm",
    targetClass: "border-finger-rm bg-finger-rm/60 ring-finger-rm/60",
  },
  rr: {
    label: "Правый безымянный",
    instrumental: "правым безымянным",
    hand: "right",
    colorVar: "--bl-finger-rr",
    zoneClass: "border-finger-rr/70 bg-finger-rr/25 text-text-primary",
    dotClass: "bg-finger-rr",
    targetClass: "border-finger-rr bg-finger-rr/60 ring-finger-rr/60",
  },
  rp: {
    label: "Правый мизинец",
    instrumental: "правым мизинцем",
    hand: "right",
    colorVar: "--bl-finger-rp",
    zoneClass: "border-finger-rp/70 bg-finger-rp/25 text-text-primary",
    dotClass: "bg-finger-rp",
    targetClass: "border-finger-rp bg-finger-rp/60 ring-finger-rp/60",
  },
};

export interface VirtualKeyDef {
  code: string;
  ru: string;
  ruShift?: string;
  en: string;
  enShift?: string;
  finger: FingerId;
  hasBump?: boolean;
  widthClass?: string;
  guide?: string;
}

export const KEY_GUIDE_DESCRIPTIONS: Record<string, string> = {
  Space:
    "Пробел (Space) — самая длинная клавиша внизу. Делает отступ между словами.",
  Backspace:
    "Backspace — в правом верхнем углу буквенного блока. Стирает лишний символ слева от курсора.",
  Enter:
    "Enter — крупная клавиша справа. Переносит курсор на новую строку или подтверждает действие.",
  ShiftLeft:
    "Левый Shift — в нижнем левом углу. Зажми и нажми букву правой руки, чтобы написать её заглавной.",
  ShiftRight:
    "Правый Shift — в нижнем правом углу. Зажми и нажми букву левой руки, чтобы написать её заглавной.",
  CapsLock:
    "Caps Lock — слева над Shift. Включает режим всех заглавных букв (не забудь выключить после слова).",
  Tab:
    "Tab — слева над Caps Lock. Делает большой отступ или переключает поля формы.",
  Delete:
    "Delete (Del) — справа от блока букв. Удаляет символ справа от курсора или выбранный файл.",
};

export const KEYBOARD_ROWS: VirtualKeyDef[][] = [
  // Цифровой ряд + Backspace + Delete
  [
    { code: "Digit1", ru: "1", ruShift: "!", en: "1", enShift: "!", finger: "lp" },
    { code: "Digit2", ru: "2", ruShift: '"', en: "2", enShift: "@", finger: "lr" },
    { code: "Digit3", ru: "3", ruShift: "№", en: "3", enShift: "#", finger: "lm" },
    { code: "Digit4", ru: "4", ruShift: ";", en: "4", enShift: "$", finger: "li" },
    { code: "Digit5", ru: "5", ruShift: "%", en: "5", enShift: "%", finger: "li" },
    { code: "Digit6", ru: "6", ruShift: ":", en: "6", enShift: "^", finger: "ri" },
    { code: "Digit7", ru: "7", ruShift: "?", en: "7", enShift: "&", finger: "ri" },
    { code: "Digit8", ru: "8", ruShift: "*", en: "8", enShift: "*", finger: "rm" },
    { code: "Digit9", ru: "9", ruShift: "(", en: "9", enShift: "(", finger: "rr" },
    { code: "Digit0", ru: "0", ruShift: ")", en: "0", enShift: ")", finger: "rp" },
    { code: "Minus", ru: "-", ruShift: "_", en: "-", enShift: "_", finger: "rp" },
    { code: "Equal", ru: "=", ruShift: "+", en: "=", enShift: "+", finger: "rp" },
    { code: "Backspace", ru: "Backspace", en: "Backspace", finger: "rp", widthClass: "w-24" },
    { code: "Delete", ru: "Del", en: "Del", finger: "rp", widthClass: "w-12" },
  ],
  // Tab + Верхний буквенный ряд
  [
    { code: "Tab", ru: "Tab", en: "Tab", finger: "lp", widthClass: "w-14" },
    { code: "KeyQ", ru: "й", ruShift: "Й", en: "q", enShift: "Q", finger: "lp" },
    { code: "KeyW", ru: "ц", ruShift: "Ц", en: "w", enShift: "W", finger: "lr" },
    { code: "KeyE", ru: "у", ruShift: "У", en: "e", enShift: "E", finger: "lm" },
    { code: "KeyR", ru: "к", ruShift: "К", en: "r", enShift: "R", finger: "li" },
    { code: "KeyT", ru: "е", ruShift: "Е", en: "t", enShift: "T", finger: "li" },
    { code: "KeyY", ru: "н", ruShift: "Н", en: "y", enShift: "Y", finger: "ri" },
    { code: "KeyU", ru: "г", ruShift: "Г", en: "u", enShift: "U", finger: "ri" },
    { code: "KeyI", ru: "ш", ruShift: "Ш", en: "i", enShift: "I", finger: "rm" },
    { code: "KeyO", ru: "щ", ruShift: "Щ", en: "o", enShift: "O", finger: "rr" },
    { code: "KeyP", ru: "з", ruShift: "З", en: "p", enShift: "P", finger: "rp" },
    { code: "BracketLeft", ru: "х", ruShift: "Х", en: "[", enShift: "{", finger: "rp" },
    { code: "BracketRight", ru: "ъ", ruShift: "Ъ", en: "]", enShift: "}", finger: "rp" },
  ],
  // CapsLock + Домашний ряд + Enter
  [
    { code: "CapsLock", ru: "Caps", en: "Caps", finger: "lp", widthClass: "w-16" },
    { code: "KeyA", ru: "ф", ruShift: "Ф", en: "a", enShift: "A", finger: "lp" },
    { code: "KeyS", ru: "ы", ruShift: "Ы", en: "s", enShift: "S", finger: "lr" },
    { code: "KeyD", ru: "в", ruShift: "В", en: "d", enShift: "D", finger: "lm" },
    { code: "KeyF", ru: "а", ruShift: "А", en: "f", enShift: "F", finger: "li", hasBump: true },
    { code: "KeyG", ru: "п", ruShift: "П", en: "g", enShift: "G", finger: "li" },
    { code: "KeyH", ru: "р", ruShift: "Р", en: "h", enShift: "H", finger: "ri" },
    { code: "KeyJ", ru: "о", ruShift: "О", en: "j", enShift: "J", finger: "ri", hasBump: true },
    { code: "KeyK", ru: "л", ruShift: "Л", en: "k", enShift: "K", finger: "rm" },
    { code: "KeyL", ru: "д", ruShift: "Д", en: "l", enShift: "L", finger: "rr" },
    { code: "Semicolon", ru: "ж", ruShift: "Ж", en: ";", enShift: ":", finger: "rp" },
    { code: "Quote", ru: "э", ruShift: "Э", en: "'", enShift: '"', finger: "rp" },
    { code: "Enter", ru: "Enter", en: "Enter", finger: "rp", widthClass: "w-20" },
  ],
  // Нижний ряд + Shift
  [
    { code: "ShiftLeft", ru: "Shift", en: "Shift", finger: "lp", widthClass: "w-20" },
    { code: "KeyZ", ru: "я", ruShift: "Я", en: "z", enShift: "Z", finger: "lp" },
    { code: "KeyX", ru: "ч", ruShift: "Ч", en: "x", enShift: "X", finger: "lr" },
    { code: "KeyC", ru: "с", ruShift: "С", en: "c", enShift: "C", finger: "lm" },
    { code: "KeyV", ru: "м", ruShift: "М", en: "v", enShift: "V", finger: "li" },
    { code: "KeyB", ru: "и", ruShift: "И", en: "b", enShift: "B", finger: "li" },
    { code: "KeyN", ru: "т", ruShift: "Т", en: "n", enShift: "N", finger: "ri" },
    { code: "KeyM", ru: "ь", ruShift: "Ь", en: "m", enShift: "M", finger: "ri" },
    { code: "Comma", ru: "б", ruShift: "Б", en: ",", enShift: "<", finger: "rm" },
    { code: "Period", ru: "ю", ruShift: "Ю", en: ".", enShift: ">", finger: "rr" },
    { code: "Slash", ru: ".", ruShift: ",", en: "/", enShift: "?", finger: "rp" },
    { code: "ShiftRight", ru: "Shift", en: "Shift", finger: "rp", widthClass: "w-20" },
  ],
  // Пробел
  [
    { code: "Space", ru: "Пробел", en: "Space", finger: "thumb", widthClass: "w-72" },
  ],
];

const ALL_VIRTUAL_KEYS: VirtualKeyDef[] = KEYBOARD_ROWS.flat();

export interface ExpectedKeyHint {
  code: string;
  finger: FingerId;
  needsShift: boolean;
  shiftCode: "ShiftLeft" | "ShiftRight" | null;
}

export function findKeyForChar(
  char: string,
  layout: TypingLayout
): ExpectedKeyHint | null {
  if (char === " ") {
    return {
      code: "Space",
      finger: "thumb",
      needsShift: false,
      shiftCode: null,
    };
  }
  if (char === "\n") {
    return {
      code: "Enter",
      finger: "rp",
      needsShift: false,
      shiftCode: null,
    };
  }

  for (const key of ALL_VIRTUAL_KEYS) {
    const base = layout === "RU" ? key.ru : key.en;
    const shifted = layout === "RU" ? key.ruShift : key.enShift;

    if (char === base) {
      return {
        code: key.code,
        finger: key.finger,
        needsShift: false,
        shiftCode: null,
      };
    }

    if (shifted && char === shifted) {
      const hand = FINGER_META[key.finger].hand;
      const shiftCode = hand === "left" ? "ShiftRight" : "ShiftLeft";
      return {
        code: key.code,
        finger: key.finger,
        needsShift: true,
        shiftCode,
      };
    }
  }

  return null;
}

export interface TypingExercise {
  ru: string;
  en: string;
  forcedLayout?: TypingLayout;
  callout?: string;
  mode?: "standard" | "backspace_fix" | "capslock_word";
  initialTextRu?: string;
  initialTextEn?: string;
}

export const TYPING_EXERCISES: Record<string, TypingExercise> = {
  typ_space: {
    ru: "кот дом",
    en: "cat dog",
    callout: "Самая длинная клавиша внизу — делает отступ между словами",
  },
  typ_backspace: {
    ru: "кот",
    en: "cat",
    mode: "backspace_fix",
    initialTextRu: "котт",
    initialTextEn: "catt",
    callout: "Стирает лишнюю букву слева от курсора",
  },
  typ_enter: {
    ru: "Привет\nМир",
    en: "Hello\nWorld",
    callout: "Переносит курсор на новую строку",
  },
  typ_shift: {
    ru: "Анна",
    en: "Anna",
    callout: "Зажми Shift и нажми букву, чтобы написать её заглавной",
  },
  typ_capslock: {
    ru: "КОД",
    en: "CODE",
    mode: "capslock_word",
    callout: "Включает режим всех заглавных букв (не забудь выключить после слова)",
  },
  typ1: {
    ru: "аоао оаоа аоао",
    en: "fjfj jfjf fjfj",
  },
  typ2: {
    ru: "ао оа аоа оао ао оа",
    en: "fj jf fjf jfj fj jf",
  },
  typ3: {
    ru: "фыва олдж фыва олдж",
    en: "asdf jkl; asdf jkl;",
  },
  typ4: {
    ru: "фасад алло дала жажда лава",
    en: "fall sad dad lad ask flask",
  },
  typ5: {
    ru: "йцукен гшщз йцук гшщз",
    en: "qwerty uiop qwer uiop",
  },
  typ6: {
    ru: "код экран урок кибер игра",
    en: "code typing power input query",
  },
  typ7: {
    ru: "ячсмит ьбю ячсм ьбю",
    en: "zxcvbnm zxcv bnm",
  },
  typ8: {
    ru: "быстрая слепая печать экономит время",
    en: "quick brown fox jumps over lazy dog",
  },
  typ9: {
    ru: "Привет Мир Код Игры",
    en: "Hello World Code Lab",
  },
  typ10: {
    ru: "Уровень 10: привет, мир! Готов?",
    en: "Level 10: hello, world! Ready?",
  },
  typ11: {
    ru: "Напиши короткий план изучения программирования для школьника.",
    en: "Напиши короткий план изучения программирования для школьника.",
    forcedLayout: "RU",
  },
  typ12: {
    ru: '<div class="card">Hello</div>',
    en: '<div class="card">Hello</div>',
    forcedLayout: "EN",
  },
  typ13: {
    ru: "съел подъезд объявление пьеса семья вьюга",
    en: "съел подъезд объявление пьеса семья вьюга",
    forcedLayout: "RU",
    callout: "Ъ — правый мизинец, Ь — правый указательный",
  },
  typ14: {
    ru: "Ура, каникулы! Ты поедешь на море?",
    en: "Hooray, holidays! Are you going to the sea?",
    callout: "! — Shift + 1, ? — Shift + 7 (RU) или Shift + / (EN)",
  },
  typ15: {
    ru: "Тетрадь по математике ученицы 6А класса Анны Ивановой",
    en: "Тетрадь по математике ученицы 6А класса Анны Ивановой",
    forcedLayout: "RU",
  },
  typ16: {
    ru: "anna.ivanova@school.ru",
    en: "anna.ivanova@school.ru",
    forcedLayout: "EN",
    callout: "@ — Shift + 2 в английской раскладке",
  },
  typ17: {
    ru: "Делу время, потехе час. Без труда не выловишь и рыбку из пруда.",
    en: "Делу время, потехе час. Без труда не выловишь и рыбку из пруда.",
    forcedLayout: "RU",
  },
  typ18: {
    ru: "Здравствуйте, Мария Петровна! Можно сдать доклад в пятницу?",
    en: "Здравствуйте, Мария Петровна! Можно сдать доклад в пятницу?",
    forcedLayout: "RU",
  },
};
