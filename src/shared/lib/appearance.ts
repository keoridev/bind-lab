import { useCallback, useSyncExternalStore } from "react";
import { applyTheme, type Theme } from "./theme";

export type PaletteId =
  | "mono-light"
  | "mono-dark"
  | "bw-light"
  | "bw-dark"
  | "paper"
  | "matcha"
  | "carbon"
  | "nord"
  | "rose-pine"
  | "dracula"
  | "catppuccin"
  | "terminal";

export type RadiusPreset = "none" | "sm" | "md";
export type FontPreset = "sans" | "mono";

export interface ThemePreset {
  id: PaletteId;
  name: string;
  mode: Theme;
  /** Атрибут data-palette на <html> (пусто для базовых новогодних тем). */
  cssPalette: string;
  swatches: {
    bg: string;
    card: string;
    accent: string;
    text: string;
  };
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: "mono-light",
    name: "Санта днём",
    mode: "light",
    cssPalette: "",
    swatches: { bg: "#ffffff", card: "#ffffff", accent: "#b5121b", text: "#2a1012" },
  },
  {
    id: "mono-dark",
    name: "Санта ночью",
    mode: "dark",
    cssPalette: "",
    swatches: { bg: "#25070b", card: "#3b1016", accent: "#e0303a", text: "#fff7f6" },
  },
  {
    id: "bw-light",
    name: "Чёрно-белая",
    mode: "light",
    cssPalette: "bw-light",
    swatches: { bg: "#ffffff", card: "#ffffff", accent: "#000000", text: "#000000" },
  },
  {
    id: "bw-dark",
    name: "Чёрная",
    mode: "dark",
    cssPalette: "bw-dark",
    swatches: { bg: "#000000", card: "#0a0a0a", accent: "#ffffff", text: "#ffffff" },
  },
  {
    id: "paper",
    name: "Paper",
    mode: "light",
    cssPalette: "paper",
    swatches: { bg: "#f5f2eb", card: "#faf8f3", accent: "#2c2620", text: "#1f1c18" },
  },
  {
    id: "matcha",
    name: "Matcha",
    mode: "light",
    cssPalette: "matcha",
    swatches: { bg: "#f2f5ef", card: "#f9fbf7", accent: "#2d5a27", text: "#182217" },
  },
  {
    id: "carbon",
    name: "Carbon",
    mode: "dark",
    cssPalette: "carbon",
    swatches: { bg: "#1c1c1e", card: "#28282c", accent: "#f66e0d", text: "#f5e6c8" },
  },
  {
    id: "nord",
    name: "Nord",
    mode: "dark",
    cssPalette: "nord",
    swatches: { bg: "#242933", card: "#2e3440", accent: "#88c0d0", text: "#eceff4" },
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    mode: "dark",
    cssPalette: "rose-pine",
    swatches: { bg: "#191724", card: "#26233a", accent: "#ebbcba", text: "#e0def4" },
  },
  {
    id: "dracula",
    name: "Dracula",
    mode: "dark",
    cssPalette: "dracula",
    swatches: { bg: "#1e1f29", card: "#282a36", accent: "#bd93f9", text: "#f8f8f2" },
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    mode: "dark",
    cssPalette: "catppuccin",
    swatches: { bg: "#181825", card: "#242436", accent: "#b4befe", text: "#cdd6f4" },
  },
  {
    id: "terminal",
    name: "Terminal",
    mode: "dark",
    cssPalette: "terminal",
    swatches: { bg: "#060906", card: "#101710", accent: "#4ade80", text: "#dfffe0" },
  },
];

export const PALETTE_STORAGE_KEY = "bindlab-palette";
export const RADIUS_STORAGE_KEY = "bindlab-radius";
export const FONT_STORAGE_KEY = "bindlab-font";

const VALID_PALETTES = new Set<string>(THEME_PRESETS.map((p) => p.id));
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readPaletteId(): PaletteId {
  const attr = document.documentElement.dataset.palette;
  if (attr && VALID_PALETTES.has(attr)) {
    return attr as PaletteId;
  }
  try {
    const saved = localStorage.getItem(PALETTE_STORAGE_KEY);
    if (saved && VALID_PALETTES.has(saved)) return saved as PaletteId;
  } catch {
    // ignore
  }
  return document.documentElement.dataset.theme === "dark"
    ? "mono-dark"
    : "mono-light";
}

function readRadius(): RadiusPreset {
  const attr = document.documentElement.dataset.radius;
  if (attr === "none" || attr === "sm" || attr === "md") return attr;
  try {
    const saved = localStorage.getItem(RADIUS_STORAGE_KEY);
    if (saved === "none" || saved === "sm" || saved === "md") return saved;
  } catch {
    // ignore
  }
  return "md";
}

function readFont(): FontPreset {
  const attr = document.documentElement.dataset.font;
  if (attr === "sans" || attr === "mono") return attr;
  try {
    const saved = localStorage.getItem(FONT_STORAGE_KEY);
    if (saved === "sans" || saved === "mono") return saved;
  } catch {
    // ignore
  }
  return "sans";
}

export function applyPalette(id: PaletteId): void {
  const preset = THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[0];
  applyTheme(preset.mode);
  if (preset.cssPalette) {
    document.documentElement.dataset.palette = preset.cssPalette;
  } else {
    delete document.documentElement.dataset.palette;
  }
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, preset.id);
  } catch {
    // ignore
  }
  notify();
}

export function applyRadius(radius: RadiusPreset): void {
  if (radius === "md") {
    delete document.documentElement.dataset.radius;
  } else {
    document.documentElement.dataset.radius = radius;
  }
  try {
    localStorage.setItem(RADIUS_STORAGE_KEY, radius);
  } catch {
    // ignore
  }
  notify();
}

export function applyFont(font: FontPreset): void {
  if (font === "sans") {
    delete document.documentElement.dataset.font;
  } else {
    document.documentElement.dataset.font = font;
  }
  try {
    localStorage.setItem(FONT_STORAGE_KEY, font);
  } catch {
    // ignore
  }
  notify();
}

export function useAppearance() {
  const palette = useSyncExternalStore<PaletteId>(
    subscribe,
    readPaletteId,
    () => "mono-light"
  );
  const radius = useSyncExternalStore<RadiusPreset>(
    subscribe,
    readRadius,
    () => "md"
  );
  const font = useSyncExternalStore<FontPreset>(
    subscribe,
    readFont,
    () => "sans"
  );

  const setPalette = useCallback((id: PaletteId) => applyPalette(id), []);
  const setRadius = useCallback((r: RadiusPreset) => applyRadius(r), []);
  const setFont = useCallback((f: FontPreset) => applyFont(f), []);

  return { palette, radius, font, setPalette, setRadius, setFont };
}
