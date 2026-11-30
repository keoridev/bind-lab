export const MODIFIER_ORDER = ["Ctrl", "Shift", "Alt", "Meta"] as const;

export type ModifierKey = (typeof MODIFIER_ORDER)[number];

/**
 * Карта отображения физических кодов клавиш (event.code) в канонические имена.
 * Позволяет корректно распознавать горячие клавиши независимо от раскладки (RU/EN).
 */
export const CODE_TO_CANONICAL_KEY: Record<string, string> = {
  KeyA: "A",
  KeyB: "B",
  KeyC: "C",
  KeyD: "D",
  KeyE: "E",
  KeyF: "F",
  KeyG: "G",
  KeyH: "H",
  KeyI: "I",
  KeyJ: "J",
  KeyK: "K",
  KeyL: "L",
  KeyM: "M",
  KeyN: "N",
  KeyO: "O",
  KeyP: "P",
  KeyQ: "Q",
  KeyR: "R",
  KeyS: "S",
  KeyT: "T",
  KeyU: "U",
  KeyV: "V",
  KeyW: "W",
  KeyX: "X",
  KeyY: "Y",
  KeyZ: "Z",
  ArrowLeft: "Left",
  ArrowRight: "Right",
  ArrowUp: "Up",
  ArrowDown: "Down",
  Backspace: "Backspace",
  Delete: "Delete",
  Enter: "Enter",
  Tab: "Tab",
  Escape: "Esc",
  Home: "Home",
  End: "End",
  Space: "Space",
};

/**
 * Читаемые подписи для механических кейкапов.
 */
export const KEYCAP_LABELS: Record<string, string> = {
  Ctrl: "Ctrl",
  Shift: "Shift",
  Alt: "Alt",
  Meta: "Cmd",
  Left: "←",
  Right: "→",
  Up: "↑",
  Down: "↓",
  Backspace: "Backspace",
  Delete: "Del",
  Enter: "Enter",
  Tab: "Tab",
  Esc: "Esc",
  Home: "Home",
  End: "End",
  Space: "Space",
};

