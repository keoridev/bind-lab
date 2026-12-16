import {
  FINGER_META,
  KEYBOARD_ROWS,
  type FingerId,
  type VirtualKeyDef,
} from "./typingData";

/** Клавиша на схеме: определение + ширина в «юнитах» (1 юнит = обычная клавиша). */
export interface DeckKey {
  def: VirtualKeyDef;
  w: number;
  /** Пустой промежуток вместо клавиши */
  gap?: boolean;
}

const BY_CODE = new Map(KEYBOARD_ROWS.flat().map((k) => [k.code, k]));

function key(
  code: string,
  w = 1,
  extra?: Partial<VirtualKeyDef> & { label?: string }
): DeckKey {
  const base = BY_CODE.get(code);
  const label = extra?.label ?? base?.en ?? code;
  const def: VirtualKeyDef = {
    code,
    ru: base?.ru ?? label,
    ruShift: base?.ruShift,
    en: base?.en ?? label,
    enShift: base?.enShift,
    finger: base?.finger ?? "thumb",
    hasBump: base?.hasBump,
    ...extra,
  };
  return { def, w };
}

function spacer(w: number): DeckKey {
  return { def: { code: `gap-${w}`, ru: "", en: "", finger: "thumb" }, w, gap: true };
}

const q = (code: string, ru: string, ruShift: string, en: string, enShift: string, finger: FingerId, w = 1) =>
  key(code, w, { ru, ruShift, en, enShift, finger });

const F_ROW: DeckKey[] = [
  key("Escape", 1.5, { label: "Esc", ru: "Esc", en: "Esc", finger: "lp" }),
  spacer(0.5),
  ...(["F1", "F2", "F3", "F4"] as const).map((c, i) =>
    key(c, 1, { ru: c, en: c, finger: (["lp", "lr", "lm", "li"] as FingerId[])[i] })
  ),
  spacer(0.25),
  ...(["F5", "F6", "F7", "F8"] as const).map((c, i) =>
    key(c, 1, { ru: c, en: c, finger: (["li", "ri", "ri", "rm"] as FingerId[])[i] })
  ),
  spacer(0.25),
  ...(["F9", "F10", "F11", "F12"] as const).map((c, i) =>
    key(c, 1, { ru: c, en: c, finger: (["rm", "rr", "rp", "rp"] as FingerId[])[i] })
  ),
];

const digits = KEYBOARD_ROWS[0].filter((k) => k.code !== "Backspace" && k.code !== "Delete");
const topLetters = KEYBOARD_ROWS[1].filter((k) => k.code !== "Tab");
const homeRow = KEYBOARD_ROWS[2].filter((k) => k.code !== "CapsLock" && k.code !== "Enter");
const bottomLetters = KEYBOARD_ROWS[3].filter((k) => !k.code.startsWith("Shift"));

const mod = (code: string, label: string, w: number, finger: FingerId): DeckKey =>
  key(code, w, { ru: label, en: label, finger });

export const MAIN_ROWS: DeckKey[][] = [
  [
    q("Backquote", "ё", "Ё", "`", "~", "lp"),
    ...digits.map((d) => key(d.code, 1)),
    mod("Backspace", "Backspace", 2, "rp"),
  ],
  [
    mod("Tab", "Tab", 1.5, "lp"),
    ...topLetters.map((d) => key(d.code, 1)),
    q("Backslash", "\\", "/", "\\", "|", "rp", 1.5),
  ],
  [
    mod("CapsLock", "Caps Lock", 1.75, "lp"),
    ...homeRow.map((d) => key(d.code, 1)),
    mod("Enter", "Enter", 2.25, "rp"),
  ],
  [
    mod("ShiftLeft", "Shift", 2.25, "lp"),
    ...bottomLetters.map((d) => key(d.code, 1)),
    mod("ShiftRight", "Shift", 2.75, "rp"),
  ],
  [
    mod("ControlLeft", "Ctrl", 1.25, "lp"),
    mod("MetaLeft", "Win", 1.25, "lp"),
    mod("AltLeft", "Alt", 1.25, "thumb"),
    key("Space", 6.25, { ru: "Пробел", en: "Space", finger: "thumb" }),
    mod("AltRight", "Alt", 1.25, "thumb"),
    mod("MetaRight", "Win", 1.25, "rp"),
    mod("ContextMenu", "Menu", 1.25, "rp"),
    mod("ControlRight", "Ctrl", 1.25, "rp"),
  ],
];

export const FUNCTION_ROW: DeckKey[] = F_ROW;

export const NAV_ROWS: DeckKey[][] = [
  [mod("Insert", "Ins", 1, "rr"), mod("Home", "Home", 1, "rm"), mod("PageUp", "PgUp", 1, "rm")],
  [mod("Delete", "Del", 1, "rr"), mod("End", "End", 1, "rm"), mod("PageDown", "PgDn", 1, "rm")],
];

export const ARROW_ROWS: DeckKey[][] = [
  [spacer(1), mod("ArrowUp", "↑", 1, "rm")],
  [mod("ArrowLeft", "←", 1, "ri"), mod("ArrowDown", "↓", 1, "rm"), mod("ArrowRight", "→", 1, "rr")],
];

export const ALL_DECK_KEYS: VirtualKeyDef[] = [
  ...FUNCTION_ROW,
  ...MAIN_ROWS.flat(),
  ...NAV_ROWS.flat(),
  ...ARROW_ROWS.flat(),
]
  .filter((k) => !k.gap)
  .map((k) => k.def);

export function findDeckKey(code: string): VirtualKeyDef | undefined {
  return ALL_DECK_KEYS.find((k) => k.code === code);
}

/** Цвет зоны пальца, которым нажимается клавиша. */
export function fingerColor(finger: FingerId): string {
  return `var(${FINGER_META[finger].colorVar})`;
}
