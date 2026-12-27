import { useCallback, useSyncExternalStore } from "react";
import { applyTheme, type Theme } from "./theme";

export type PaletteId =
  | "mono-light"
  | "mono-dark"
  | "bw-light"
  | "bw-dark"
  | "notebook"
  | "board";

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
    header: string;
    accent: string;
    text: string;
  };
}

/** Три пары «светлая и тёмная». Каждая повторяет настоящую вещь, поэтому их немного. */
export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: "mono-light",
    name: "Санта днём",
    mode: "light",
    cssPalette: "",
    swatches: { bg: "#ffffff", header: "#ad111a", accent: "#b5121b", text: "#2a1012" },
  },
  {
    id: "mono-dark",
    name: "Санта ночью",
    mode: "dark",
    cssPalette: "",
    swatches: { bg: "#25070b", header: "#ad111a", accent: "#ffa3a7", text: "#fff7f6" },
  },
  {
    id: "notebook",
    name: "Тетрадь",
    mode: "light",
    cssPalette: "notebook",
    swatches: { bg: "#ffffff", header: "#1f4fa8", accent: "#1f4fa8", text: "#14234a" },
  },
  {
    id: "board",
    name: "Доска",
    mode: "dark",
    cssPalette: "board",
    swatches: { bg: "#1d3a2f", header: "#7a4a22", accent: "#ffe07a", text: "#f8f8ef" },
  },
  {
    id: "bw-light",
    name: "Белая",
    mode: "light",
    cssPalette: "bw-light",
    swatches: { bg: "#ffffff", header: "#ffffff", accent: "#000000", text: "#000000" },
  },
  {
    id: "bw-dark",
    name: "Чёрная",
    mode: "dark",
    cssPalette: "bw-dark",
    swatches: { bg: "#000000", header: "#0a0a0a", accent: "#ffffff", text: "#ffffff" },
  },
];

/** Темы, которых больше нет: у кого стояла такая, получает похожую. Тот же список в index.html. */
export const RETIRED_PALETTES: Readonly<Record<string, PaletteId>> = {
  paper: "notebook",
  matcha: "notebook",
  terminal: "board",
  carbon: "mono-dark",
  nord: "mono-dark",
  "rose-pine": "mono-dark",
  dracula: "mono-dark",
  catppuccin: "mono-dark",
};

export const PALETTE_STORAGE_KEY = "bindlab-palette";
export const RADIUS_STORAGE_KEY = "bindlab-radius";
export const FONT_STORAGE_KEY = "bindlab-font";

const VALID_PALETTES = new Set<string>(THEME_PRESETS.map((p) => p.id));

/** Тема по сохранённому названию; убранная заменяется похожей, незнакомая — null. */
export function resolvePalette(saved: string | null | undefined): PaletteId | null {
  if (!saved) return null;
  if (VALID_PALETTES.has(saved)) return saved as PaletteId;
  return Object.hasOwn(RETIRED_PALETTES, saved) ? RETIRED_PALETTES[saved] : null;
}

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readPaletteId(): PaletteId {
  const attr = resolvePalette(document.documentElement.dataset.palette);
  if (attr) return attr;
  try {
    const saved = resolvePalette(localStorage.getItem(PALETTE_STORAGE_KEY));
    if (saved) return saved;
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
