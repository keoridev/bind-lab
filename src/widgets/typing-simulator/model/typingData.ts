import { PHRASE_POOLS } from "./phraseTexts";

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
  // Esc + Цифровой ряд + Backspace + Delete
  [
    { code: "Escape", ru: "Esc", en: "Esc", finger: "lp", widthClass: "w-11" },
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
    { code: "Backspace", ru: "Backspace", en: "Backspace", finger: "rp", widthClass: "w-22" },
    { code: "Delete", ru: "Del", en: "Del", finger: "rp", widthClass: "w-11" },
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
  // Нижний ряд управления: Ctrl, Alt, Пробел, стрелки
  [
    { code: "ControlLeft", ru: "Ctrl", en: "Ctrl", finger: "lp", widthClass: "w-14" },
    { code: "AltLeft", ru: "Alt", en: "Alt", finger: "thumb", widthClass: "w-12" },
    { code: "Space", ru: "Пробел", en: "Space", finger: "thumb", widthClass: "w-64" },
    { code: "AltRight", ru: "Alt", en: "Alt", finger: "thumb", widthClass: "w-12" },
    { code: "ControlRight", ru: "Ctrl", en: "Ctrl", finger: "rp", widthClass: "w-14" },
    { code: "ArrowLeft", ru: "←", en: "←", finger: "rm", widthClass: "w-9" },
    { code: "ArrowUp", ru: "↑", en: "↑", finger: "rr", widthClass: "w-9" },
    { code: "ArrowDown", ru: "↓", en: "↓", finger: "rr", widthClass: "w-9" },
    { code: "ArrowRight", ru: "→", en: "→", finger: "rp", widthClass: "w-9" },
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

export interface KeySequenceStep {
  code: string;
  /** Допустимые альтернативные коды (например ControlLeft или ControlRight) */
  altCodes?: string[];
  label: string;
  prompt: string;
  finger: FingerId;
}

export interface TypingExercise {
  ru: string;
  en: string;
  forcedLayout?: TypingLayout;
  mode?: "standard" | "backspace_fix" | "capslock_word" | "key_sequence";
  initialTextRu?: string;
  initialTextEn?: string;
  /** Для уроков/экзаменов на функциональные клавиши */
  sequence?: KeySequenceStep[];
}

export const TYPING_EXERCISES: Record<string, TypingExercise> = {
  // ===== РЕЖИМ 1: ИЗУЧЕНИЕ КЛАВИШ =====
  typ_space: {
    ru: "кот дом",
    en: "cat dog",
  },
  typ_backspace: {
    ru: "кот",
    en: "cat",
    mode: "backspace_fix",
    initialTextRu: "котт",
    initialTextEn: "catt",
  },
  typ_enter: {
    ru: "Привет\nМир",
    en: "Hello\nWorld",
  },
  typ_enter_caps: {
    ru: "Мама\nПапа\nОльга",
    en: "Mom\nDad\nOlga",
  },
  typ_exam_keys_1: {
    ru: "кот спит\nдом ждет",
    en: "cat runs\ndog sits",
  },
  typ_shift: {
    ru: "Анна и Олег",
    en: "Anna and Max",
  },
  typ_capslock: {
    ru: "КОД",
    en: "CODE",
    mode: "capslock_word",
  },
  typ_punct: {
    ru: "Уровень 2: привет, мир! Готов?",
    en: "Level 2: hello, world! Ready?",
  },
  typ_shift_mix: {
    ru: "Ура! Что? Да: 5 из 10 (50%).",
    en: "Yes! What? Yes: 5 of 10 (50%).",
  },
  typ_exam_keys_2: {
    ru: "Привет, Анна! Тест 5: готово?",
    en: "Hello, Anna! Test 5: ready?",
  },
  // id typ_nav_del_tab / typ_nav_arrows_mods сохранены ради прогресса пользователей.
  typ_nav_del_tab: {
    ru: "ок",
    en: "ok",
    mode: "key_sequence",
    sequence: [
      { code: "Tab", label: "Tab", prompt: "Сделай отступ клавишей Tab", finger: "lp" },
      { code: "Escape", label: "Esc", prompt: "Закрой диалог отмены клавишей Esc", finger: "lp" },
      { code: "Tab", label: "Tab", prompt: "Перейди к следующему полю через Tab", finger: "lp" },
      { code: "Escape", label: "Esc", prompt: "Отмени действие клавишей Esc", finger: "lp" },
    ],
  },
  typ_delete: {
    ru: "ок",
    en: "ok",
    mode: "key_sequence",
    sequence: [
      { code: "Delete", label: "Delete", prompt: "Удали символ справа от курсора клавишей Delete (Del)", finger: "rp" },
      { code: "Backspace", label: "Backspace", prompt: "Удали символ слева от курсора клавишей Backspace", finger: "rp" },
      { code: "Delete", label: "Delete", prompt: "Снова удали символ справа клавишей Delete", finger: "rp" },
      { code: "Backspace", label: "Backspace", prompt: "Снова удали символ слева клавишей Backspace", finger: "rp" },
    ],
  },
  typ_nav_arrows_mods: {
    ru: "ок",
    en: "ok",
    mode: "key_sequence",
    sequence: [
      { code: "ArrowRight", label: "→", prompt: "Сдвинь курсор вправо стрелкой →", finger: "rp" },
      { code: "ArrowLeft", label: "←", prompt: "Верни курсор влево стрелкой ←", finger: "rm" },
      { code: "ArrowUp", label: "↑", prompt: "Поднимись на строку выше стрелкой ↑", finger: "rr" },
      { code: "ArrowDown", label: "↓", prompt: "Опустись на строку ниже стрелкой ↓", finger: "rr" },
    ],
  },
  typ_nav_mods: {
    ru: "ок",
    en: "ok",
    mode: "key_sequence",
    sequence: [
      { code: "ControlLeft", altCodes: ["ControlRight"], label: "Ctrl", prompt: "Нажми модификатор Ctrl", finger: "lp" },
      { code: "AltLeft", altCodes: ["AltRight"], label: "Alt", prompt: "Нажми модификатор Alt", finger: "thumb" },
      { code: "ControlLeft", altCodes: ["ControlRight"], label: "Ctrl", prompt: "Ещё раз нажми Ctrl", finger: "lp" },
      { code: "AltLeft", altCodes: ["AltRight"], label: "Alt", prompt: "Ещё раз нажми Alt", finger: "thumb" },
    ],
  },
  typ_exam_keys_3: {
    ru: "ок",
    en: "ok",
    mode: "key_sequence",
    sequence: [
      { code: "Tab", label: "Tab", prompt: "Шаг 1: отступ или переход поля", finger: "lp" },
      { code: "Delete", label: "Delete", prompt: "Шаг 2: удалить символ справа", finger: "rp" },
      { code: "ArrowLeft", label: "←", prompt: "Шаг 3: шаг курсора влево", finger: "rm" },
      { code: "ArrowRight", label: "→", prompt: "Шаг 4: шаг курсора вправо", finger: "rp" },
      { code: "ControlLeft", altCodes: ["ControlRight"], label: "Ctrl", prompt: "Шаг 5: главный модификатор команд", finger: "lp" },
      { code: "Escape", label: "Esc", prompt: "Шаг 6: отмена / выход", finger: "lp" },
    ],
  },

  // ===== РЕЖИМ 2: СЛЕПАЯ ПЕЧАТЬ =====
  // Тексты каждого урока используют только буквы, уже изученные к этому шагу.
  // 1 · Домашний ряд
  typ_touch_pos: {
    ru: "аоао оаоа ао оа аоа оао",
    en: "fjfj jfjf fj jf fjf jfj",
  },
  typ_touch_left: {
    ru: "фыва фыва аывф вафы фава аыфв ваыф",
    en: "asdf asdf fdsa dasf fads fsda sdaf",
  },
  typ_touch_right: {
    ru: "олдж олдж жлдо джло ждол лоджд",
    en: "jkl; jkl; ;lkj lj;k kl;j jk;l l;kj",
  },
  typ_touch_home: {
    ru: "фыва олдж фыва олдж алло дала вода",
    en: "asdf jkl; asdf jkl; fall sad lad ask",
  },
  typ_touch_gh: {
    ru: "пр рп пара фара жара дыра лапа вал дар пол лад",
    en: "gh hg flag glad hall dash flash salad half gash",
  },
  typ_exam_home: {
    ru: "фара пара жара дыра лапа вал дар пол лад алло",
    en: "fall flask dad sad lad ask all dad",
  },

  // 2 · Верхний ряд
  typ_touch_top_l: {
    ru: "йцуке екуцй цуйке укол кофе удар лук куда",
    en: "qwert trewq wert red tree dew fat gate",
  },
  typ_touch_top_r: {
    ru: "нгшщз зщшгн гора зола шарф нога",
    en: "yuiop poiuy pull oil hoop pool",
  },
  typ_touch_top: {
    ru: "йцукенгшщз урок гора зола шарф угол шорох кофе нога",
    en: "qwertyuiop power poetry prefer opera outer ready quite",
  },
  typ_touch_mix_top: {
    ru: "олег гора зола шарф угол кофе нога порог дрова загар",
    en: "power ride quiet flash opera slope sleep fruit",
  },
  typ_exam_top: {
    ru: "порог дрова загар укол шорох зола угол лопух",
    en: "power query write route proud editor type",
  },

  // 3 · Нижний ряд
  typ_touch_bottom_l: {
    ru: "ячсм мсчя смяч сом сама мама чаша",
    en: "zxcv vcxz xczv cad cask vase zeal dock",
  },
  typ_touch_bottom_r: {
    ru: "итьбю юбьти тьби бить быть тип лить",
    en: "bnm,. .,mnb bnm mnb man bank band",
  },
  typ_touch_bottom: {
    ru: "ячсмитьбю мяч время мысль быстрый путь",
    en: "zxcvbnm zebra cabin mixer next move box",
  },
  typ_touch_mix_bottom: {
    ru: "мясо сыр чай кофе торт лимон банан",
    en: "mix code bank zero vice jump cabin",
  },
  typ_exam_bottom: {
    ru: "мясо часы быстро минута тюбик сменить мысль ячмень",
    en: "zinc exam mixer cabin zebra climb movie bunch",
  },

  // 4 · Регистр, знаки и цифры
  typ_touch_caps: {
    ru: "Анна Олег Мария Иван Ольга Денис Вера",
    en: "Anna Max Mia Ivan Olga Dan Vera",
  },
  typ_touch_enter_caps: {
    ru: "Анна пришла.\nОна ждет.\nМы идем.",
    en: "Anna came.\nShe waits.\nWe go.",
  },
  typ_touch_punct: {
    ru: "Да. Нет, да! Кто? Вот: тут; там.",
    en: "Yes. No, yes! Who? Here: now; then.",
  },
  typ_touch_brackets: {
    ru: 'Он сказал: "Привет" (громко) - и ушел.',
    en: `He said: "Hi" (loudly), it's - fine.`,
  },
  typ_touch_digits: {
    ru: "Тест 15, урок 20 и 3-й этап: 7 из 10 (70%).",
    en: "Test 15, lesson 20 and step 3: 7 of 10 (70%).",
  },
  typ_touch_shift_mix: {
    ru: "Счет: 3 к 1! Кто? Мы (100%): да.",
    en: "Score: 3 to 1! Who? We (100%): yes.",
  },

  // 5 · Практика и тексты
  typ_touch_full: {
    ru: "Быстрая слепая печать экономит время на учебе и в проектах.",
    en: "Quick touch typing saves time during study and coding projects.",
  },
  typ_touch_prompt: {
    ru: 'Напиши краткий план урока по теме "Погода" для 5 класса.\nОбъясни простыми словами: что такое переменная?',
    en: 'Write a short lesson plan on "Weather" for grade 5.\nExplain in simple words: what is a variable?',
  },
  typ_touch_code: {
    ru: "const sum = (a, b) => a + b;\nconsole.log(sum(2, 3));",
    en: "const sum = (a, b) => a + b;\nconsole.log(sum(2, 3));",
    forcedLayout: "EN",
  },
  typ_touch_blind: {
    ru: "Слепая печать - это когда пальцы знают, где какая буква, а глаза смотрят на экран.",
    en: "Touch typing means your fingers know where every key is while your eyes stay on the screen.",
  },
  typ_exam_speed: {
    ru: "Навык слепой печати помогает думать о задаче, а не искать глазами буквы на клавиатуре.",
    en: "Touch typing lets you focus on your ideas instead of looking down at the keyboard keys.",
  },
  // ===== РЕЖИМ 3: ПРЕДЛОЖЕНИЯ — первая фраза набора; в тренажёре фраза меняется каждую попытку =====
  ...Object.fromEntries(
    Object.entries(PHRASE_POOLS).map(([id, pool]) => [
      id,
      { ru: pool.ru[0], en: pool.en[0] },
    ])
  ),
};
