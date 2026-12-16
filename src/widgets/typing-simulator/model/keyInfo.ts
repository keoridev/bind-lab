import { ARROW_ROWS, findDeckKey, FUNCTION_ROW, MAIN_ROWS, NAV_ROWS } from "./keyboardDeck";
import { FINGER_META, type FingerId, type TypingLayout } from "./typingData";

export interface KeyHotkey {
  combo: string;
  does: string;
}

export interface KeyInfo {
  code: string;
  /** Крупный заголовок карточки */
  title: string;
  /** Что на клавише в RU и EN */
  caps: { ru: string; en: string } | null;
  role: string;
  where: string;
  finger: FingerId;
  /** «Каким пальцем» с рукой: «Левый указательный» */
  fingerLabel: string;
  hotkeys: KeyHotkey[];
}

const LETTER_HOTKEYS: Record<string, KeyHotkey[]> = {
  KeyA: [{ combo: "Ctrl + A", does: "выделить всё" }],
  KeyC: [{ combo: "Ctrl + C", does: "копировать" }],
  KeyV: [{ combo: "Ctrl + V", does: "вставить" }, { combo: "Win + V", does: "история буфера" }],
  KeyX: [{ combo: "Ctrl + X", does: "вырезать" }],
  KeyZ: [{ combo: "Ctrl + Z", does: "отменить действие" }],
  KeyY: [{ combo: "Ctrl + Y", does: "вернуть отменённое" }],
  KeyS: [{ combo: "Ctrl + S", does: "сохранить" }],
  KeyF: [{ combo: "Ctrl + F", does: "найти на странице" }],
  KeyT: [{ combo: "Ctrl + T", does: "новая вкладка" }, { combo: "Ctrl + Shift + T", does: "вернуть закрытую вкладку" }],
  KeyW: [{ combo: "Ctrl + W", does: "закрыть вкладку" }],
  KeyN: [{ combo: "Ctrl + N", does: "новое окно или файл" }],
  KeyP: [{ combo: "Ctrl + P", does: "печать" }],
  KeyR: [{ combo: "Ctrl + R", does: "обновить страницу" }, { combo: "Win + R", does: "окно «Выполнить»" }],
  KeyD: [{ combo: "Win + D", does: "показать рабочий стол" }, { combo: "Ctrl + D", does: "добавить в закладки" }],
  KeyE: [{ combo: "Win + E", does: "открыть Проводник" }],
  KeyL: [{ combo: "Win + L", does: "заблокировать компьютер" }, { combo: "Ctrl + L", does: "адресная строка" }],
  KeyH: [{ combo: "Ctrl + H", does: "заменить в тексте или история" }],
  KeyB: [{ combo: "Ctrl + B", does: "жирный шрифт" }],
  KeyI: [{ combo: "Ctrl + I", does: "курсив" }],
  KeyU: [{ combo: "Ctrl + U", does: "подчёркивание" }],
  KeyK: [{ combo: "Ctrl + K", does: "вставить ссылку" }],
  KeyO: [{ combo: "Ctrl + O", does: "открыть файл" }],
  KeyQ: [{ combo: "Ctrl + Q", does: "выйти из программы" }],
  KeyM: [{ combo: "Win + M", does: "свернуть все окна" }],
  KeyG: [{ combo: "Ctrl + G", does: "следующее совпадение при поиске" }],
};

interface SpecialKey {
  title: string;
  role: string;
  where: string;
  hotkeys: KeyHotkey[];
}

const SPECIAL: Record<string, SpecialKey> = {
  Escape: { title: "Esc", role: "Отменяет или закрывает: диалоги, меню, полноэкранный режим.", where: "Левый верхний угол, над цифровым рядом.", hotkeys: [{ combo: "Ctrl + Shift + Esc", does: "диспетчер задач" }] },
  Tab: { title: "Tab", role: "Делает отступ в тексте или переходит к следующему полю формы.", where: "Слева, над Caps Lock.", hotkeys: [{ combo: "Alt + Tab", does: "переключить окно" }, { combo: "Ctrl + Tab", does: "следующая вкладка" }] },
  CapsLock: { title: "Caps Lock", role: "Включает режим заглавных букв. Нажми ещё раз, чтобы выключить.", where: "Слева, над левым Shift.", hotkeys: [] },
  ShiftLeft: { title: "Shift", role: "Заглавные буквы и верхние символы на клавишах с двумя знаками.", where: "Нижний ряд слева. Такой же есть справа.", hotkeys: [{ combo: "Shift + →", does: "выделить по символам" }, { combo: "Alt + Shift", does: "сменить раскладку" }] },
  ShiftRight: { title: "Shift", role: "Заглавные буквы и верхние символы. Правым Shift печатают буквы левой руки.", where: "Нижний ряд справа.", hotkeys: [{ combo: "Shift + End", does: "выделить до конца строки" }] },
  ControlLeft: { title: "Ctrl", role: "Модификатор: вместе с другой клавишей запускает команду.", where: "Нижний левый угол.", hotkeys: [{ combo: "Ctrl + C / V", does: "копировать и вставить" }, { combo: "Ctrl + Z", does: "отмена" }, { combo: "Ctrl + A", does: "выделить всё" }] },
  ControlRight: { title: "Ctrl", role: "Модификатор: вместе с другой клавишей запускает команду.", where: "Нижний ряд справа.", hotkeys: [{ combo: "Ctrl + →", does: "прыжок на слово вправо" }] },
  AltLeft: { title: "Alt", role: "Модификатор: меню программ и системные команды.", where: "Нижний ряд, справа от Win.", hotkeys: [{ combo: "Alt + Tab", does: "переключить окно" }, { combo: "Alt + F4", does: "закрыть окно" }, { combo: "Alt + Shift", does: "сменить раскладку" }] },
  AltRight: { title: "Alt", role: "Модификатор; в некоторых раскладках вводит особые символы.", where: "Нижний ряд, справа от пробела.", hotkeys: [] },
  MetaLeft: { title: "Win", role: "Клавиша Windows: меню «Пуск» и системные команды.", where: "Нижний ряд, между Ctrl и Alt.", hotkeys: [{ combo: "Win + E", does: "Проводник" }, { combo: "Win + D", does: "рабочий стол" }, { combo: "Win + L", does: "блокировка" }, { combo: "Win + Пробел", does: "сменить раскладку" }] },
  MetaRight: { title: "Win", role: "Клавиша Windows (есть не на всех клавиатурах справа).", where: "Нижний ряд, справа от Alt.", hotkeys: [] },
  ContextMenu: { title: "Menu", role: "Открывает контекстное меню, как правая кнопка мыши.", where: "Нижний ряд, слева от правого Ctrl.", hotkeys: [{ combo: "Shift + F10", does: "то же меню" }] },
  Space: { title: "Пробел", role: "Отступ между словами. Самая длинная клавиша, её нажимают большими пальцами.", where: "Нижний ряд по центру.", hotkeys: [{ combo: "Win + Пробел", does: "сменить раскладку" }, { combo: "Ctrl + Пробел", does: "подсказки в редакторах кода" }] },
  Enter: { title: "Enter", role: "Новая строка, отправка сообщения, подтверждение действия.", where: "Правая сторона, над правым Shift.", hotkeys: [{ combo: "Ctrl + Enter", does: "отправить в мессенджерах" }, { combo: "Alt + Enter", does: "свойства файла" }] },
  Backspace: { title: "Backspace", role: "Стирает символ слева от курсора.", where: "Правый верхний угол буквенного блока.", hotkeys: [{ combo: "Ctrl + Backspace", does: "стереть слово целиком" }] },
  Delete: { title: "Delete", role: "Стирает символ справа от курсора или удаляет выбранный файл.", where: "Блок навигации, справа от основной клавиатуры.", hotkeys: [{ combo: "Ctrl + Delete", does: "стереть слово справа" }, { combo: "Shift + Delete", does: "удалить мимо корзины" }] },
  Insert: { title: "Insert", role: "Переключает вставку и замену текста; редко нужна.", where: "Блок навигации, верхний ряд слева.", hotkeys: [{ combo: "Ctrl + Insert", does: "копировать" }, { combo: "Shift + Insert", does: "вставить" }] },
  Home: { title: "Home", role: "Курсор в начало строки.", where: "Блок навигации, верхний ряд по центру.", hotkeys: [{ combo: "Ctrl + Home", does: "в начало документа" }, { combo: "Shift + Home", does: "выделить до начала строки" }] },
  End: { title: "End", role: "Курсор в конец строки.", where: "Блок навигации, нижний ряд по центру.", hotkeys: [{ combo: "Ctrl + End", does: "в конец документа" }, { combo: "Shift + End", does: "выделить до конца строки" }] },
  PageUp: { title: "Page Up", role: "Листает страницу вверх на один экран.", where: "Блок навигации, верхний ряд справа.", hotkeys: [{ combo: "Ctrl + PgUp", does: "предыдущая вкладка" }] },
  PageDown: { title: "Page Down", role: "Листает страницу вниз на один экран.", where: "Блок навигации, нижний ряд справа.", hotkeys: [{ combo: "Ctrl + PgDn", does: "следующая вкладка" }] },
  ArrowUp: { title: "Стрелка вверх", role: "Двигает курсор или выбор на строку вверх.", where: "Блок стрелок, центр сверху.", hotkeys: [{ combo: "Shift + ↑", does: "выделить строки вверх" }, { combo: "Alt + ↑", does: "на уровень вверх в Проводнике" }] },
  ArrowDown: { title: "Стрелка вниз", role: "Двигает курсор или выбор на строку вниз.", where: "Блок стрелок, центр снизу.", hotkeys: [{ combo: "Shift + ↓", does: "выделить строки вниз" }] },
  ArrowLeft: { title: "Стрелка влево", role: "Двигает курсор на символ влево.", where: "Блок стрелок, слева.", hotkeys: [{ combo: "Ctrl + ←", does: "на слово назад" }, { combo: "Alt + ←", does: "назад в браузере" }] },
  ArrowRight: { title: "Стрелка вправо", role: "Двигает курсор на символ вправо.", where: "Блок стрелок, справа.", hotkeys: [{ combo: "Ctrl + →", does: "на слово вперёд" }, { combo: "Alt + →", does: "вперёд в браузере" }] },
  Backquote: { title: "Ё / `", role: "Буква «ё» в русской раскладке, обратный апостроф в английской.", where: "Левый верхний угол цифрового ряда.", hotkeys: [] },
  Backslash: { title: "\\ / |", role: "Обратная косая черта и вертикальная черта; в русской раскладке точка.", where: "Правый край верхнего буквенного ряда.", hotkeys: [] },
};

for (let i = 1; i <= 12; i += 1) {
  const f: Record<number, KeyHotkey[]> = {
    1: [{ combo: "F1", does: "справка" }],
    2: [{ combo: "F2", does: "переименовать файл" }],
    3: [{ combo: "F3", does: "поиск" }],
    4: [{ combo: "Alt + F4", does: "закрыть окно" }],
    5: [{ combo: "F5", does: "обновить страницу" }],
    6: [{ combo: "F6", does: "перейти к адресной строке" }],
    7: [],
    8: [],
    9: [],
    10: [],
    11: [{ combo: "F11", does: "полный экран" }],
    12: [{ combo: "F12", does: "инструменты разработчика" }],
  };
  SPECIAL[`F${i}`] = {
    title: `F${i}`,
    role: "Функциональная клавиша: действие зависит от программы.",
    where: "Верхний ряд клавиатуры.",
    hotkeys: f[i],
  };
}

const ROW_NAMES: Record<string, string> = {
  Digit: "Цифровой ряд",
  Top: "Верхний ряд букв",
  Home: "Домашний ряд",
  Bottom: "Нижний ряд букв",
};

function rowOf(code: string): string | null {
  if (/^Digit|^Minus$|^Equal$/.test(code)) return ROW_NAMES.Digit;
  if (/^Key[QWERTYUIOP]$|^Bracket/.test(code)) return ROW_NAMES.Top;
  if (/^Key[ASDFGHJKL]$|^Semicolon$|^Quote$/.test(code)) return ROW_NAMES.Home;
  if (/^Key[ZXCVBNM]$|^Comma$|^Period$|^Slash$/.test(code)) return ROW_NAMES.Bottom;
  return null;
}

/** Человеческое имя пальца: «Левый указательный». */
export function fingerLabel(finger: FingerId): string {
  return FINGER_META[finger].label;
}

/** Карточка клавиши по коду физической клавиши (event.code). */
export function getKeyInfo(code: string, layout: TypingLayout = "RU"): KeyInfo | null {
  const def = findDeckKey(code);
  if (!def) return null;
  const special = SPECIAL[code];
  const caps = special ? null : { ru: def.ru, en: def.en };
  if (special) {
    return {
      code,
      title: special.title,
      caps: null,
      role: special.role,
      where: special.where,
      finger: def.finger,
      fingerLabel: fingerLabel(def.finger),
      hotkeys: special.hotkeys,
    };
  }
  const shown = layout === "RU" ? def.ru : def.en;
  const isLetter = /^Key/.test(code);
  const row = rowOf(code);
  const hasShift = def.enShift && def.enShift !== def.en.toUpperCase();
  return {
    code,
    title: shown.length === 1 ? shown.toUpperCase() : shown,
    caps,
    role: isLetter
      ? `Печатает букву «${def.ru.toUpperCase()}» в русской раскладке и «${def.en.toUpperCase()}» в английской. С Shift буква заглавная.`
      : hasShift
        ? `Печатает «${def.en}» и «${def.enShift}» с Shift в английской раскладке, «${def.ru}» и «${def.ruShift}» в русской.`
        : `Печатает «${def.en}».`,
    where: `${row ?? "Основной блок"}.${def.hasBump ? " На клавише есть выступ — по нему находят домашнюю позицию." : ""}`,
    finger: def.finger,
    fingerLabel: fingerLabel(def.finger),
    hotkeys: LETTER_HOTKEYS[code] ?? (/^Digit[1-9]$/.test(code)
      ? [{ combo: `Ctrl + ${code.slice(-1)}`, does: `перейти на вкладку ${code.slice(-1)} в браузере` }]
      : []),
  };
}

export interface KeyZone {
  id: string;
  title: string;
  desc: string;
  /** Коды клавиш зоны */
  codes: string[];
}

const codesOf = (rows: { def: { code: string }; gap?: boolean }[][]) =>
  rows.flat().filter((k) => !k.gap).map((k) => k.def.code);

export const KEY_ZONES: KeyZone[] = [
  {
    id: "function",
    title: "Функциональный ряд",
    desc: "Esc и F1–F12 сверху. Команды зависят от программы: F5 обновляет страницу, F11 включает полный экран.",
    codes: FUNCTION_ROW.filter((k) => !k.gap).map((k) => k.def.code),
  },
  {
    id: "digits",
    title: "Цифровой ряд",
    desc: "Цифры и символы над ними (с Shift). Backspace в конце ряда стирает ошибку.",
    codes: MAIN_ROWS[0].map((k) => k.def.code),
  },
  {
    id: "top",
    title: "Верхний ряд букв",
    desc: "Й Ц У К Е Н Г Ш Щ З. Пальцы тянутся вверх от домашнего ряда и возвращаются обратно.",
    codes: MAIN_ROWS[1].map((k) => k.def.code),
  },
  {
    id: "home",
    title: "Домашний ряд",
    desc: "Ф Ы В А — левая рука, О Л Д Ж — правая. Пальцы лежат здесь всегда, на F и J есть выступы.",
    codes: MAIN_ROWS[2].map((k) => k.def.code),
  },
  {
    id: "bottom",
    title: "Нижний ряд букв",
    desc: "Я Ч С М И Т Ь Б Ю. Пальцы тянутся вниз к себе и возвращаются на домашний ряд.",
    codes: MAIN_ROWS[3].map((k) => k.def.code),
  },
  {
    id: "modifiers",
    title: "Модификаторы",
    desc: "Shift, Ctrl, Alt, Win и Caps Lock сами ничего не печатают: меняют действие других клавиш.",
    codes: [
      "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight",
      "AltLeft", "AltRight", "MetaLeft", "MetaRight", "CapsLock", "Tab", "ContextMenu",
    ],
  },
  {
    id: "space",
    title: "Пробел",
    desc: "Самая длинная клавиша. Нажимается большими пальцами обеих рук.",
    codes: ["Space"],
  },
  {
    id: "navigation",
    title: "Навигация",
    desc: "Home, End, PgUp, PgDn, Insert, Delete и стрелки двигают курсор и листают страницу без мыши.",
    codes: [...codesOf(NAV_ROWS), ...codesOf(ARROW_ROWS)],
  },
];
