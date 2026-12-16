import type { SystemKeyEvent } from "./types";

const MODIFIER_KEYS: Record<string, string> = {
  ControlLeft: "Control",
  ControlRight: "Control",
  AltLeft: "Alt",
  AltRight: "Alt",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  MetaLeft: "Meta",
  MetaRight: "Meta",
};

/** Код → токен уровня (`ctrl`, `alt`, `shift`, `meta`), как в `TopicLevel.keys`. */
const MODIFIER_TOKENS: Record<string, string> = {
  ControlLeft: "ctrl",
  ControlRight: "ctrl",
  AltLeft: "alt",
  AltRight: "alt",
  ShiftLeft: "shift",
  ShiftRight: "shift",
  MetaLeft: "meta",
  MetaRight: "meta",
};

const NAMED_KEYS: Record<string, string> = {
  Escape: "Escape",
  Tab: "Tab",
  Enter: "Enter",
  NumpadEnter: "Enter",
  Backspace: "Backspace",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  Space: " ",
  CapsLock: "CapsLock",
  ContextMenu: "ContextMenu",
  PrintScreen: "PrintScreen",
  Pause: "Pause",
  NumLock: "NumLock",
  ScrollLock: "ScrollLock",
};

const PUNCTUATION: Record<string, [string, string]> = {
  Backquote: ["`", "~"],
  Minus: ["-", "_"],
  Equal: ["=", "+"],
  BracketLeft: ["[", "{"],
  BracketRight: ["]", "}"],
  Backslash: ["\\", "|"],
  Semicolon: [";", ":"],
  Quote: ["'", '"'],
  Comma: [",", "<"],
  Period: [".", ">"],
  Slash: ["/", "?"],
};

const SHIFTED_DIGITS = ")!@#$%^&*(";

export function isModifierCode(code: string): boolean {
  return code in MODIFIER_TOKENS;
}

/**
 * Значение `KeyboardEvent.key` для синтетического события. Буквы — латиница (как у
 * английской раскладки): уровни сверяют `code`, а `key` нужен для модификаторов
 * и именованных клавиш.
 */
export function domKeyFor(code: string, shift: boolean, capsLock = false): string {
  if (MODIFIER_KEYS[code]) return MODIFIER_KEYS[code];
  if (NAMED_KEYS[code]) return NAMED_KEYS[code];
  if (/^F\d{1,2}$/.test(code)) return code;
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) {
    const upper = shift !== capsLock;
    return upper ? letter[1] : letter[1].toLowerCase();
  }
  const digit = /^Digit(\d)$/.exec(code);
  if (digit) return shift ? SHIFTED_DIGITS[Number(digit[1])] : digit[1];
  const numpad = /^Numpad(\d)$/.exec(code);
  if (numpad) return numpad[1];
  if (PUNCTUATION[code]) return PUNCTUATION[code][shift ? 1 : 0];
  return "Unidentified";
}

/** `KeyboardEvent.location`: 1 — левый модификатор, 2 — правый, 0 — обычная клавиша. */
function locationOf(code: string): number {
  if (!isModifierCode(code)) return 0;
  return code.endsWith("Right") ? 2 : 1;
}

/** Параметры для `new KeyboardEvent(...)`, повторяющие настоящее событие браузера. */
export function toKeyboardEventInit(event: SystemKeyEvent): KeyboardEventInit {
  const { modifiers } = event;
  return {
    code: event.code,
    key: domKeyFor(event.code, modifiers.shift, modifiers.capsLock),
    ctrlKey: modifiers.ctrl,
    altKey: modifiers.alt,
    shiftKey: modifiers.shift,
    metaKey: modifiers.win,
    repeat: event.repeat,
    location: locationOf(event.code),
    bubbles: true,
    cancelable: true,
    composed: true,
  };
}

/** Человекочитаемое название по `code`, если источник его не дал. */
export function labelForCode(code: string): string {
  const token = MODIFIER_TOKENS[code];
  if (token) return { ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" }[token] ?? code;
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code === "Escape") return "Esc";
  if (code === "Space") return "Пробел";
  return code;
}

/** Браузерное событие → тот же формат, что приходит из Rust. */
export function fromDomEvent(event: KeyboardEvent): SystemKeyEvent {
  return {
    code: event.code,
    vkCode: null,
    scanCode: null,
    key: labelForCode(event.code),
    type: event.type === "keyup" ? "keyup" : "keydown",
    repeat: event.repeat,
    modifiers: {
      ctrl: event.ctrlKey,
      alt: event.altKey,
      shift: event.shiftKey,
      win: event.metaKey,
      capsLock: event.getModifierState?.("CapsLock") ?? false,
    },
    prevented: false,
    timeMs: Math.round(event.timeStamp),
    source: "browser",
  };
}

/**
 * Токены сочетания в формате уровней: `["ctrl", "KeyL"]`, `["meta", "KeyE"]`.
 * Модификаторы идут первыми в порядке Ctrl → Alt → Shift → Win.
 */
export function comboTokens(event: SystemKeyEvent): string[] {
  const { modifiers } = event;
  const tokens: string[] = [];
  if (modifiers.ctrl) tokens.push("ctrl");
  if (modifiers.alt) tokens.push("alt");
  if (modifiers.shift) tokens.push("shift");
  if (modifiers.win) tokens.push("meta");
  if (!isModifierCode(event.code)) tokens.push(event.code);
  return tokens;
}

/** «Ctrl + L», «Win + E», «Alt + Tab»; для одиночного модификатора — «Win». */
export function formatCombo(event: SystemKeyEvent): string {
  if (event.type === "keyup" || isModifierCode(event.code)) {
    if (comboTokens(event).length <= 1) return labelForCode(event.code);
  }
  return comboTokens(event)
    .map((token) =>
      ({ ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" })[token] ?? labelForCode(token)
    )
    .join(" + ");
}

/** Совпадает ли нажатие с сочетанием уровня (порядок токенов не важен, лишних быть не должно). */
export function matchesCombo(event: SystemKeyEvent, expected: readonly string[]): boolean {
  if (event.type !== "keydown") return false;
  const actual = new Set(comboTokens(event));
  return actual.size === expected.length && expected.every((token) => actual.has(token));
}
