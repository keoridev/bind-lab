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
}

export interface KeyEncyclopediaEntry {
  code: string;
  title: string;
  category: KeyCategory;
  summary: string;
  finger: FingerId;
  handLabel: string;
  fingerLabel: string;
  shortcuts: KeyShortcutTip[];
}

interface SpecialKeyInfo {
  title: string;
  category: KeyCategory;
  summary: string;
  finger: FingerId;
  shortcuts: KeyShortcutTip[];
}

const SPECIAL_KEYS: Record<string, SpecialKeyInfo> = {
  Space: {
    title: "Пробел (Space)",
    category: "Управляющая",
    summary:
      "Самая длинная клавиша внизу. Ставит отступ между словами, а в видеоплеерах и играх часто ставит паузу или делает прыжок.",
    finger: "thumb",
    shortcuts: [
      { combo: "Win + Пробел", desc: "Переключить язык раскладки RU / EN" },
      { combo: "Пробел (в видео)", desc: "Пауза или воспроизведение ролика" },
      { combo: "Shift + Пробел", desc: "Прокрутить страницу браузера вверх" },
    ],
  },
  Backspace: {
    title: "Backspace",
    category: "Управляющая",
    summary:
      "Стирает один символ слева от курсора. Главная клавиша для быстрого исправления опечаток во время набора.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + Backspace", desc: "Удалить целое слово слева сразу" },
      { combo: "Ctrl + Z", desc: "Вернуть удалённый текст обратно" },
    ],
  },
  Delete: {
    title: "Delete (Del)",
    category: "Управляющая",
    summary:
      "Удаляет символ справа от курсора, а в Проводнике отправляет выделенный файл или папку в Корзину.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + Delete", desc: "Удалить целое слово справа от курсора" },
      { combo: "Shift + Delete", desc: "Удалить файл навсегда минуя Корзину" },
    ],
  },
  Enter: {
    title: "Enter (Ввод)",
    category: "Управляющая",
    summary:
      "Переносит курсор на новую строку в тексте, отправляет сообщение в чате или подтверждает выбранное действие.",
    finger: "rp",
    shortcuts: [
      { combo: "Shift + Enter", desc: "Новая строка в чате без отправки сообщения" },
      { combo: "Ctrl + Enter", desc: "Быстро отправить форму или письмо" },
    ],
  },
  Escape: {
    title: "Escape (Esc)",
    category: "Управляющая",
    summary:
      "Клавиша «отмена и выход». Закрывает всплывающие окна, меню, полноэкранный режим видео и отменяет текущее действие.",
    finger: "lp",
    shortcuts: [
      { combo: "Ctrl + Shift + Esc", desc: "Открыть Диспетчер задач Windows" },
      { combo: "Esc", desc: "Выйти из полноэкранного режима" },
    ],
  },
  Tab: {
    title: "Tab (Табуляция)",
    category: "Навигация",
    summary:
      "Делает аккуратный отступ в тексте и коде, а в формах и анкетах мгновенно переводит курсор в следующее поле без мыши.",
    finger: "lp",
    shortcuts: [
      { combo: "Alt + Tab", desc: "Быстро переключиться между открытыми окнами" },
      { combo: "Ctrl + Tab", desc: "Перейти к следующей вкладке браузера" },
      { combo: "Shift + Tab", desc: "Вернуться к предыдущему полю формы" },
    ],
  },
  CapsLock: {
    title: "Caps Lock",
    category: "Модификатор",
    summary:
      "Переключает все буквы в ЗАГЛАВНЫЙ режим до повторного нажатия. Удобно для аббревиатур, но важно не забыть выключить.",
    finger: "lp",
    shortcuts: [
      { combo: "Shift + буква", desc: "Одна заглавная буква без включения Caps Lock" },
    ],
  },
  ShiftLeft: {
    title: "Левый Shift",
    category: "Модификатор",
    summary:
      "Удерживай левым мизинцем, чтобы напечатать заглавную букву правой рукой или ввести верхние знаки на клавишах.",
    finger: "lp",
    shortcuts: [
      { combo: "Shift + Стрелки", desc: "Точно выделить текст по символам" },
      { combo: "Alt + Shift", desc: "Переключить раскладку RU / EN" },
      { combo: "Ctrl + Shift + T", desc: "Вернуть случайно закрытую вкладку" },
    ],
  },
  ShiftRight: {
    title: "Правый Shift",
    category: "Модификатор",
    summary:
      "Удерживай правым мизинцем, чтобы напечатать заглавную букву левой рукой — так руки остаются в правильной позиции.",
    finger: "rp",
    shortcuts: [
      { combo: "Shift + Home / End", desc: "Выделить текст до начала или конца строки" },
      { combo: "Shift + Enter", desc: "Перенести строку в мессенджере без отправки" },
    ],
  },
  ControlLeft: {
    title: "Левый Ctrl",
    category: "Модификатор",
    summary:
      "Главный модификатор команд. Сам по себе ничего не печатает, но в паре с буквами копирует, вставляет, отменяет и сохраняет.",
    finger: "lp",
    shortcuts: [
      { combo: "Ctrl + C / Ctrl + V", desc: "Скопировать и вставить текст или файл" },
      { combo: "Ctrl + Z", desc: "Отменить последнее действие" },
      { combo: "Ctrl + F", desc: "Найти слово на странице или в документе" },
    ],
  },
  ControlRight: {
    title: "Правый Ctrl",
    category: "Модификатор",
    summary:
      "Дублирует левый Ctrl под правую руку — удобно нажимать сочетания со стрелками (например, прыгать по словам).",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + ← / →", desc: "Прыгать курсором через целые слова" },
      { combo: "Ctrl + Backspace", desc: "Удалить слово целиком" },
    ],
  },
  AltLeft: {
    title: "Левый Alt",
    category: "Модификатор",
    summary:
      "Модификатор переключения и системных команд. Помогает мгновенно менять окна, язык ввода и управлять браузером.",
    finger: "thumb",
    shortcuts: [
      { combo: "Alt + Tab", desc: "Переключиться между приложениями" },
      { combo: "Alt + Shift", desc: "Переключить язык клавиатуры" },
      { combo: "Alt + F4", desc: "Закрыть активное окно программы" },
    ],
  },
  AltRight: {
    title: "Правый Alt (AltGr)",
    category: "Модификатор",
    summary:
      "Правый Alt работает как модификатор и на некоторых раскладках открывает дополнительные символы.",
    finger: "thumb",
    shortcuts: [
      { combo: "Alt + ← / →", desc: "Назад и вперёд по истории в браузере" },
      { combo: "Alt + Tab", desc: "Переключение между окнами" },
    ],
  },
  ArrowLeft: {
    title: "Стрелка влево (←)",
    category: "Навигация",
    summary: "Сдвигает текстовый курсор на один символ влево без удаления текста.",
    finger: "rm",
    shortcuts: [
      { combo: "Ctrl + ←", desc: "Прыгнуть на одно слово влево" },
      { combo: "Shift + ←", desc: "Выделить один символ влево" },
      { combo: "Alt + ←", desc: "Вернуться на предыдущую страницу в браузере" },
    ],
  },
  ArrowRight: {
    title: "Стрелка вправо (→)",
    category: "Навигация",
    summary: "Сдвигает текстовый курсор на один символ вправо без удаления текста.",
    finger: "rp",
    shortcuts: [
      { combo: "Ctrl + →", desc: "Прыгнуть на одно слово вправо" },
      { combo: "Shift + →", desc: "Выделить один символ вправо" },
      { combo: "Alt + →", desc: "Перейти вперёд по истории в браузере" },
    ],
  },
  ArrowUp: {
    title: "Стрелка вверх (↑)",
    category: "Навигация",
    summary: "Переводит курсор на строку выше, а в терминале и поиске возвращает предыдущую команду.",
    finger: "rr",
    shortcuts: [
      { combo: "Shift + ↑", desc: "Выделить строку выше" },
      { combo: "↑ (в терминале)", desc: "Подставить прошлую команду" },
    ],
  },
  ArrowDown: {
    title: "Стрелка вниз (↓)",
    category: "Навигация",
    summary: "Переводит курсор на строку ниже или листает списки и подсказки вниз.",
    finger: "rr",
    shortcuts: [
      { combo: "Shift + ↓", desc: "Выделить строку ниже" },
      { combo: "Ctrl + ↓", desc: "Перейти к следующему абзацу" },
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
      summary: special.summary,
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

    const homeNote = def.hasBump
      ? " На этой клавише есть тактильная насечка — опора для указательного пальца в слепой печати."
      : "";

    const summary = isDigit
      ? `Печатает цифру «${mainChar}», а с зажатым Shift вводит знак «${shiftChar ?? mainChar}».`
      : isPunct
        ? `Вводит символ «${mainChar}» (${layout}), а с Shift — «${shiftChar ?? mainChar}».`
        : `Буквенная клавиша «${mainChar}» (в ${layout === "RU" ? "английской" : "русской"} раскладке — «${otherChar}»).${homeNote}`;

    const shortcuts: KeyShortcutTip[] = [];
    if (shiftChar) {
      shortcuts.push({
        combo: `Shift + ${mainChar}`,
        desc: isDigit || isPunct ? `Ввести символ «${shiftChar}»` : `Написать заглавную «${shiftChar}»`,
      });
    }
    if (code === "KeyC") {
      shortcuts.push({ combo: "Ctrl + C", desc: "Скопировать выделенный текст или файл" });
    } else if (code === "KeyV") {
      shortcuts.push({ combo: "Ctrl + V", desc: "Вставить скопированное из буфера" });
    } else if (code === "KeyX") {
      shortcuts.push({ combo: "Ctrl + X", desc: "Вырезать выделенный фрагмент" });
    } else if (code === "KeyZ") {
      shortcuts.push({ combo: "Ctrl + Z", desc: "Отменить последнее действие" });
    } else if (code === "KeyA") {
      shortcuts.push({ combo: "Ctrl + A", desc: "Выделить весь текст целиком" });
    } else if (code === "KeyF") {
      shortcuts.push({ combo: "Ctrl + F", desc: "Открыть поиск по странице или тексту" });
    } else if (code === "KeyS") {
      shortcuts.push({ combo: "Ctrl + S", desc: "Сохранить документ или файл" });
    } else if (code === "KeyT") {
      shortcuts.push({ combo: "Ctrl + T", desc: "Открыть новую вкладку в браузере" });
    } else if (code === "KeyW") {
      shortcuts.push({ combo: "Ctrl + W", desc: "Закрыть текущую вкладку" });
    } else if (code === "KeyE") {
      shortcuts.push({ combo: "Win + E", desc: "Открыть Проводник Windows" });
    } else if (code === "KeyD") {
      shortcuts.push({ combo: "Win + D", desc: "Свернуть все окна и показать рабочий стол" });
    } else {
      shortcuts.push({
        combo: "Alt + Shift",
        desc: `Переключить между «${mainChar}» и «${otherChar}»`,
      });
    }

    return {
      code,
      title: `Клавиша ${mainChar} (${otherChar})`,
      category,
      summary,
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
    summary: "Дополнительная системная или функциональная клавиша клавиатуры.",
    finger: "rp",
    handLabel: "Правая рука",
    fingerLabel: FINGER_META.rp.label,
    shortcuts: [
      { combo: "Esc", desc: "Отменить действие или закрыть окно" },
    ],
  };
}
