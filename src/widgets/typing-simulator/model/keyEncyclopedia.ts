import {
  FINGER_META,
  type FingerId,
  KEYBOARD_ROWS,
  type TypingLayout,
} from "./typingData";

export type KeyCategory =
  | "Буквенная"
  | "Цифровая"
  | "Модификатор"
  | "Навигация"
  | "Управляющая"
  | "Знак препинания";

export interface KeyShortcutTip {
  combo: string;
  desc: string;
  /** Коды клавиш на виртуальной клавиатуре для подсветки при клике на сочетание */
  codes: string[];
}

export interface KeyEncyclopediaEntry {
  code: string;
  title: string;
  category: KeyCategory;
  whatItDoes: string;
  lifeExample: string;
  howToPress: string;
  finger: FingerId;
  handLabel: string;
  fingerLabel: string;
  shortcuts: KeyShortcutTip[];
}

interface SpecialKeyInfo {
  title: string;
  category: KeyCategory;
  whatItDoes: string;
  lifeExample: string;
  howToPress: string;
  finger: FingerId;
  shortcuts: KeyShortcutTip[];
}

const SPECIAL_KEYS: Record<string, SpecialKeyInfo> = {
  Space: {
    title: "Пробел (Space)",
    category: "Управляющая",
    whatItDoes: "Ставит пустой отступ между словами, чтобы текст не склеивался.",
    lifeExample: "После каждого слова в чате или сочинении; ещё ставит видео на YouTube на паузу.",
    howToPress: "Нажимай большим пальцем любой руки, не отрывая остальные пальцы от букв.",
    finger: "thumb",
    shortcuts: [
      { combo: "Win + Пробел", desc: "Быстро переключить язык клавиатуры RU / EN.", codes: ["Space"] },
      { combo: "Shift + Пробел", desc: "Прокрутить страницу в браузере вверх на один экран.", codes: ["ShiftLeft", "Space"] },
    ],
  },
  Backspace: {
    title: "Backspace",
    category: "Управляющая",
    whatItDoes: "Стирает один символ слева от курсора.",
    lifeExample: "Написал «приветт» с лишней буквой — одно нажатие сразу исправляет опечатку.",
    howToPress: "Тянись правым мизинцем в правый верхний угол букв и возвращай палец назад.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + Backspace", desc: "Удаляет сразу целое слово слева, не по одной букве.", codes: ["ControlLeft", "Backspace"] },
      { combo: "Ctrl + Z", desc: "Отменяет случайное удаление и возвращает текст обратно.", codes: ["ControlLeft", "KeyZ"] },
    ],
  },
  Delete: {
    title: "Delete (Del)",
    category: "Управляющая",
    whatItDoes: "Удаляет символ справа от курсора или выбранный файл.",
    lifeExample: "Курсор стоит перед лишним словом, или нужно отправить ненужную картинку в Корзину.",
    howToPress: "Нажимай правым мизинцем — не путай с Backspace, который стирает влево.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + Delete", desc: "Удаляет целое слово справа от курсора.", codes: ["ControlLeft", "Delete"] },
      { combo: "Shift + Delete", desc: "Удаляет файл навсегда, минуя Корзину.", codes: ["ShiftLeft", "Delete"] },
    ],
  },
  Enter: {
    title: "Enter (Ввод)",
    category: "Управляющая",
    whatItDoes: "Переносит курсор на новую строку или подтверждает действие.",
    lifeExample: "Начать новый абзац в документе, отправить сообщение другу или запустить поиск.",
    howToPress: "Нажимай правым мизинцем с края домашнего ряда.",
    finger: "rp",
    shortcuts: [
      { combo: "Shift + Enter", desc: "Переносит строку в мессенджере без отправки сообщения.", codes: ["ShiftLeft", "Enter"] },
      { combo: "Ctrl + Enter", desc: "Быстро отправляет письмо или заполненную форму.", codes: ["ControlLeft", "Enter"] },
    ],
  },
  Escape: {
    title: "Escape (Esc)",
    category: "Управляющая",
    whatItDoes: "Отменяет текущее действие и закрывает всплывающие окна.",
    lifeExample: "Выйти из полноэкранного видео, закрыть случайно открытое меню или поставить игру на паузу.",
    howToPress: "Нажимай левым мизинцем в самом верхнем левом углу клавиатуры.",
    finger: "lp",
    shortcuts: [
      { combo: "Ctrl + Shift + Esc", desc: "Открывает Диспетчер задач Windows, если программа зависла.", codes: ["ControlLeft", "ShiftLeft", "Escape"] },
    ],
  },
  Tab: {
    title: "Tab (Табуляция)",
    category: "Навигация",
    whatItDoes: "Делает ровный отступ или переводит курсор в следующее поле.",
    lifeExample: "Ввел логин на сайте → нажал Tab → сразу печатаешь пароль без клика мышкой.",
    howToPress: "Нажимай левым мизинцем слева от буквы «Й» («Q»).",
    finger: "lp",
    shortcuts: [
      { combo: "Alt + Tab", desc: "Мгновенно переключает между открытыми окнами.", codes: ["AltLeft", "Tab"] },
      { combo: "Ctrl + Tab", desc: "Переходит на следующую вкладку браузера.", codes: ["ControlLeft", "Tab"] },
      { combo: "Shift + Tab", desc: "Возвращает курсор на предыдущее поле формы.", codes: ["ShiftLeft", "Tab"] },
    ],
  },
  CapsLock: {
    title: "Caps Lock",
    category: "Модификатор",
    whatItDoes: "Включает и выключает режим ВСЕХ ЗАГЛАВНЫХ БУКВ.",
    lifeExample: "Нужно написать аббревиатуру вроде «СССР» или заголовок «ВАЖНО».",
    howToPress: "Нажимай левым мизинцем. Не забывай выключить после слова — для одной заглавной лучше Shift.",
    finger: "lp",
    shortcuts: [
      { combo: "Shift + буква", desc: "Ставит одну заглавную букву и не оставляет заглавный режим включённым.", codes: ["ShiftLeft", "KeyF"] },
    ],
  },
  ShiftLeft: {
    title: "Левый Shift",
    category: "Модификатор",
    whatItDoes: "Делает следующую букву заглавной или вводит верхний знак на клавише.",
    lifeExample: "Написать имя «Олег» с большой буквы или поставить знак вопроса «?».",
    howToPress: "Удерживай левым мизинцем, пока нажимаешь букву правой рукой. Не путай с Caps Lock.",
    finger: "lp",
    shortcuts: [
      { combo: "Alt + Shift", desc: "Переключает раскладку клавиатуры между RU и EN.", codes: ["AltLeft", "ShiftLeft"] },
      { combo: "Shift + ← / →", desc: "Выделяет текст по одному символу без мыши.", codes: ["ShiftLeft", "ArrowRight"] },
      { combo: "Ctrl + Shift + T", desc: "Возвращает случайно закрытую вкладку в браузере.", codes: ["ControlLeft", "ShiftLeft", "KeyT"] },
    ],
  },
  ShiftRight: {
    title: "Правый Shift",
    category: "Модификатор",
    whatItDoes: "Делает заглавную букву или верхний знак для клавиш левой руки.",
    lifeExample: "Написать имя «Анна» или «Саша» с большой буквы, не ломая постановку левой руки.",
    howToPress: "Удерживай правым мизинцем, пока левой рукой нажимаешь нужную букву.",
    finger: "rp",
    shortcuts: [
      { combo: "Shift + Enter", desc: "Переносит строку в чате, не отправляя сообщение.", codes: ["ShiftRight", "Enter"] },
      { combo: "Shift + ← / →", desc: "Аккуратно выделяет нужные буквы в строке.", codes: ["ShiftRight", "ArrowLeft"] },
    ],
  },
  ControlLeft: {
    title: "Левый Ctrl",
    category: "Модификатор",
    whatItDoes: "Запускает быстрые команды в паре с другими клавишами.",
    lifeExample: "Скопировать абзац для доклада (Ctrl + C), вставить его (Ctrl + V) или отменить ошибку (Ctrl + Z).",
    howToPress: "Удерживай левым мизинцем и не отпускай, пока нажимаешь вторую клавишу.",
    finger: "lp",
    shortcuts: [
      { combo: "Ctrl + C / Ctrl + V", desc: "Скопировать и вставить текст, картинку или файл.", codes: ["ControlLeft", "KeyC", "KeyV"] },
      { combo: "Ctrl + Z", desc: "Отменить последнее действие или вернуть удалённое.", codes: ["ControlLeft", "KeyZ"] },
      { combo: "Ctrl + F", desc: "Найти нужное слово на странице или в документе.", codes: ["ControlLeft", "KeyF"] },
    ],
  },
  ControlRight: {
    title: "Правый Ctrl",
    category: "Модификатор",
    whatItDoes: "Работает так же, как левый Ctrl, но удобно расположен под правую руку.",
    lifeExample: "Быстро прыгать по словам в тексте с помощью стрелок, не тянувшись через всю клавиатуру.",
    howToPress: "Удерживай правым мизинцем вместе со стрелками или Backspace.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + ← / →", desc: "Перепрыгивает курсором через целые слова.", codes: ["ControlRight", "ArrowRight"] },
      { combo: "Ctrl + Backspace", desc: "Стирает всё слово слева одним нажатием.", codes: ["ControlRight", "Backspace"] },
    ],
  },
  AltLeft: {
    title: "Левый Alt",
    category: "Модификатор",
    whatItDoes: "Переключает окна, язык ввода и запускает системные команды.",
    lifeExample: "Перепрыгнуть из браузера в Блокнот за долю секунды или поменять раскладку RU/EN.",
    howToPress: "Удерживай большим пальцем левой руки, не отпуская при нажатии второй клавиши.",
    finger: "thumb",
    shortcuts: [
      { combo: "Alt + Tab", desc: "Переключает между открытыми программами.", codes: ["AltLeft", "Tab"] },
      { combo: "Alt + Shift", desc: "Меняет язык клавиатуры RU / EN.", codes: ["AltLeft", "ShiftLeft"] },
      { combo: "Alt + ←", desc: "Возвращает на прошлую страницу в браузере.", codes: ["AltLeft", "ArrowLeft"] },
    ],
  },
  AltRight: {
    title: "Правый Alt",
    category: "Модификатор",
    whatItDoes: "Модификатор под правую руку для переключения истории и системных сочетаний.",
    lifeExample: "Листать историю браузера назад и вперёд прямо с клавиатуры.",
    howToPress: "Удерживай правым большим пальцем при нажатии стрелки или другой клавиши.",
    finger: "thumb",
    shortcuts: [
      { combo: "Alt + ← / →", desc: "Назад и вперёд по страницам в браузере.", codes: ["AltRight", "ArrowLeft"] },
      { combo: "Alt + Tab", desc: "Переключение между открытыми окнами.", codes: ["AltRight", "Tab"] },
    ],
  },
  ArrowLeft: {
    title: "Стрелка влево (←)",
    category: "Навигация",
    whatItDoes: "Двигает курсор на один символ влево без удаления текста.",
    lifeExample: "Заметил опечатку в середине слова — дойди туда стрелкой и поправь только одну букву.",
    howToPress: "Нажимай правым средним или указательным пальцем в блоке стрелок.",
    finger: "rm",
    shortcuts: [
      { combo: "Ctrl + ←", desc: "Прыгает на целое слово влево.", codes: ["ControlLeft", "ArrowLeft"] },
      { combo: "Shift + ←", desc: "Выделяет символы влево для копирования или удаления.", codes: ["ShiftLeft", "ArrowLeft"] },
      { combo: "Alt + ←", desc: "Возвращает на предыдущую страницу в браузере.", codes: ["AltLeft", "ArrowLeft"] },
    ],
  },
  ArrowRight: {
    title: "Стрелка вправо (→)",
    category: "Навигация",
    whatItDoes: "Двигает курсор на один символ вправо без удаления текста.",
    lifeExample: "Перейти в конец слова после исправления опечатки или перемотать видео вперёд на 5 секунд.",
    howToPress: "Нажимай правым мизинцем или безымянным в блоке стрелок.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + →", desc: "Прыгает на целое слово вправо.", codes: ["ControlLeft", "ArrowRight"] },
      { combo: "Shift + →", desc: "Выделяет символы вправо.", codes: ["ShiftLeft", "ArrowRight"] },
    ],
  },
  ArrowUp: {
    title: "Стрелка вверх (↑)",
    category: "Навигация",
    whatItDoes: "Переносит курсор на строку выше или листает список вверх.",
    lifeExample: "Подняться к прошлому абзацу в редакторе или вернуть прошлую команду в терминале.",
    howToPress: "Нажимай правым безымянным пальцем.",
    finger: "rr",
    shortcuts: [
      { combo: "Shift + ↑", desc: "Выделяет текст на строку выше.", codes: ["ShiftLeft", "ArrowUp"] },
    ],
  },
  ArrowDown: {
    title: "Стрелка вниз (↓)",
    category: "Навигация",
    whatItDoes: "Переносит курсор на строку ниже или листает подсказки поиска вниз.",
    lifeExample: "Выбрать нужный вариант из выпадающей подсказки Google без мышки.",
    howToPress: "Нажимай правым безымянным пальцем.",
    finger: "rr",
    shortcuts: [
      { combo: "Shift + ↓", desc: "Выделяет текст на строку ниже.", codes: ["ShiftLeft", "ArrowDown"] },
    ],
  },
};

const HAND_LABELS: Record<"left" | "right" | "thumb", string> = {
  left: "Левая рука",
  right: "Правая рука",
  thumb: "Большой палец",
};

const ALL_KEYS = KEYBOARD_ROWS.flat();

export function lookupKeyEncyclopedia(
  code: string,
  layout: TypingLayout
): KeyEncyclopediaEntry {
  const special = SPECIAL_KEYS[code];
  if (special) {
    const meta = FINGER_META[special.finger];
    return {
      code,
      title: special.title,
      category: special.category,
      whatItDoes: special.whatItDoes,
      lifeExample: special.lifeExample,
      howToPress: special.howToPress,
      finger: special.finger,
      handLabel: HAND_LABELS[meta.hand],
      fingerLabel: meta.label,
      shortcuts: special.shortcuts,
    };
  }

  const def = ALL_KEYS.find((k) => k.code === code);
  if (def) {
    const meta = FINGER_META[def.finger];
    const mainChar = (layout === "RU" ? def.ru : def.en).toUpperCase();
    const otherChar = (layout === "RU" ? def.en : def.ru).toUpperCase();
    const shiftChar = layout === "RU" ? def.ruShift : def.enShift;
    const oppShift = meta.hand === "left" ? "ShiftRight" : "ShiftLeft";
    const oppShiftName = meta.hand === "left" ? "правый Shift" : "левый Shift";

    const isDigit = code.startsWith("Digit");
    const isPunct =
      code === "Minus" ||
      code === "Equal" ||
      code === "Slash" ||
      (layout === "EN" &&
        (code === "Comma" ||
          code === "Period" ||
          code === "Semicolon" ||
          code === "Quote" ||
          code === "BracketLeft" ||
          code === "BracketRight"));

    const category: KeyCategory = isDigit
      ? "Цифровая"
      : isPunct
        ? "Знак препинания"
        : "Буквенная";

    const whatItDoes = isDigit
      ? `Печатает цифру «${mainChar}», а с зажатым Shift — символ «${shiftChar ?? mainChar}».`
      : isPunct
        ? `Вводит знак «${mainChar}» в раскладке ${layout}, а с Shift — «${shiftChar ?? mainChar}».`
        : `Печатает букву «${mainChar}» (в ${layout === "RU" ? "английской" : "русской"} раскладке — «${otherChar}»).`;

    const lifeExample = def.hasBump
      ? `На «${mainChar}» есть выпуклая насечка — именно по ней пальцы находят своё место, не глядя на клавиатуру.`
      : isDigit
        ? `Пригодится для номеров заданий, дат, паролей и знака «${shiftChar ?? mainChar}» в предложениях.`
        : isPunct
          ? `Помогает аккуратно оформлять предложения, списки и адреса сайтов.`
          : `Используется в обычном наборе текста и в сочетаниях с Ctrl / Alt.`;

    const howToPress = def.hasBump
      ? `Положи ${meta.instrumental} прямо на насечку — это твоя стартовая опора.`
      : `Нажимай ${meta.instrumental}, а для заглавной или верхнего знака зажми ${oppShiftName}.`;

    const shortcuts: KeyShortcutTip[] = [];
    if (shiftChar) {
      shortcuts.push({
        combo: `Shift + ${mainChar}`,
        desc:
          isDigit || isPunct
            ? `Вводит символ «${shiftChar}».`
            : `Пишет заглавную букву «${shiftChar}».`,
        codes: [oppShift, code],
      });
    }

    const commonByCode: Record<string, KeyShortcutTip> = {
      KeyC: { combo: "Ctrl + C", desc: "Копирует выделенный текст или файл в буфер обмена.", codes: ["ControlLeft", "KeyC"] },
      KeyV: { combo: "Ctrl + V", desc: "Вставляет скопированное из буфера обмена.", codes: ["ControlLeft", "KeyV"] },
      KeyX: { combo: "Ctrl + X", desc: "Вырезает выделенный фрагмент, чтобы перенести его в другое место.", codes: ["ControlLeft", "KeyX"] },
      KeyZ: { combo: "Ctrl + Z", desc: "Отменяет последнее действие, если что-то случайно удалил.", codes: ["ControlLeft", "KeyZ"] },
      KeyA: { combo: "Ctrl + A", desc: "Выделяет весь текст в документе одним нажатием.", codes: ["ControlLeft", "KeyA"] },
      KeyF: { combo: "Ctrl + F", desc: "Открывает быстрый поиск нужного слова на странице.", codes: ["ControlLeft", "KeyF"] },
      KeyS: { combo: "Ctrl + S", desc: "Сохраняет изменения в документе или проекте.", codes: ["ControlLeft", "KeyS"] },
      KeyT: { combo: "Ctrl + T", desc: "Открывает новую вкладку в браузере.", codes: ["ControlLeft", "KeyT"] },
      KeyW: { combo: "Ctrl + W", desc: "Закрывает текущую вкладку в браузере.", codes: ["ControlLeft", "KeyW"] },
      KeyE: { combo: "Win + E", desc: "Открывает Проводник с файлами и папками.", codes: ["KeyE"] },
      KeyD: { combo: "Win + D", desc: "Сворачивает все окна и показывает рабочий стол.", codes: ["KeyD"] },
    };

    if (commonByCode[code]) {
      shortcuts.push(commonByCode[code]);
    } else {
      shortcuts.push({
        combo: "Alt + Shift",
        desc: `Переключает клавишу между «${mainChar}» и «${otherChar}».`,
        codes: ["AltLeft", "ShiftLeft"],
      });
    }

    return {
      code,
      title: `Клавиша ${mainChar} (${otherChar})`,
      category,
      whatItDoes,
      lifeExample,
      howToPress,
      finger: def.finger,
      handLabel: HAND_LABELS[meta.hand],
      fingerLabel: meta.label,
      shortcuts,
    };
  }

  return {
    code,
    title: `Клавиша ${code}`,
    category: "Управляющая",
    whatItDoes: "Дополнительная системная клавиша клавиатуры.",
    lifeExample: "Используется операционной системой или специальными программами.",
    howToPress: "Нажимай ближайшим удобным пальцем, не сбивая основную позицию.",
    finger: "rp",
    handLabel: "Правая рука",
    fingerLabel: FINGER_META.rp.label,
    shortcuts: [
      { combo: "Esc", desc: "Отменяет действие или закрывает окно.", codes: ["Escape"] },
    ],
  };
}

// ===== Фильтры и поиск для вкладки «Что за клавиша?» =====

export type KeyFilterId =
  | "all"
  | "basic"
  | "modifiers"
  | "navigation"
  | "editing";

export const KEY_FILTERS: { id: KeyFilterId; label: string }[] = [
  { id: "all", label: "Все" },
  { id: "basic", label: "Базовые и ввод" },
  { id: "modifiers", label: "Модификаторы" },
  { id: "navigation", label: "Навигация" },
  { id: "editing", label: "Редактирование" },
];

/** К какой категории фильтра относится клавиша (кроме «Все»). */
export function keyFilterOf(code: string): Exclude<KeyFilterId, "all"> {
  if (
    code.startsWith("Shift") ||
    code.startsWith("Control") ||
    code.startsWith("Alt") ||
    code === "CapsLock"
  ) {
    return "modifiers";
  }
  if (code.startsWith("Arrow") || code === "Tab" || code === "Escape") {
    return "navigation";
  }
  if (code === "Backspace" || code === "Delete") return "editing";
  return "basic";
}

export function matchesKeyFilter(code: string, filter: KeyFilterId): boolean {
  return filter === "all" || keyFilterOf(code) === filter;
}

function normalizeSearch(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е");
}

/** Слова запроса: «ctrl+c» и «Ctrl C» дают одни и те же токены. */
export function searchTokens(query: string): string[] {
  return normalizeSearch(query).split(/[\s+]+/).filter(Boolean);
}

function words(text: string): string[] {
  return normalizeSearch(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

/** Каждое слово запроса — это начало отдельного слова из `parts` (по разным словам). */
function tokensMatchParts(tokens: string[], parts: string[]): boolean {
  const free = [...parts];
  for (const token of tokens) {
    const i = free.findIndex((part) => part.startsWith(token));
    if (i < 0) return false;
    free.splice(i, 1);
  }
  return true;
}

/**
 * Коды клавиш, подходящие под запрос: ищем по началу слов в названии, коде
 * и категории, а также по частям сочетаний из справочника («ctrl+c» найдёт
 * только C, а не все клавиши, у которых есть сочетание с Ctrl).
 * Пустой запрос подходит всем клавишам.
 */
export function searchKeyCodes(
  query: string,
  layout: TypingLayout
): Set<string> {
  const tokens = searchTokens(query);
  const result = new Set<string>();
  for (const key of ALL_KEYS) {
    if (tokens.length === 0) {
      result.add(key.code);
      continue;
    }
    const entry = lookupKeyEncyclopedia(key.code, layout);
    const ownWords = words(
      [entry.title, entry.code, entry.category, key.ru, key.en].join(" ")
    );
    const byName = tokensMatchParts(tokens, ownWords);
    const byCombo =
      tokens.length > 1 &&
      entry.shortcuts.some((s) => tokensMatchParts(tokens, words(s.combo)));
    const bySingleCombo =
      tokens.length === 1 &&
      entry.shortcuts.some((s) =>
        words(s.combo).some((w) => w.startsWith(tokens[0]))
      );
    if (byName || byCombo || bySingleCombo) result.add(key.code);
  }
  return result;
}
