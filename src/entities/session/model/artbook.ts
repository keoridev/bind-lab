/** Раскраски из книги наклеек: что закрашено и какие наклейки приклеены. */
export interface PlacedSticker {
  id: string;
  /** Середина наклейки на листе 120 × 90. */
  x: number;
  y: number;
  /** Во сколько раз крупнее обычной. */
  s: number;
  /** Поворот в градусах. */
  r: number;
}

export interface ArtPage {
  /** Номер области → номер краски. */
  fills: Record<string, number>;
  stickers: PlacedSticker[];
  /** Хоть раз закрашен целиком: за это наклейки, и ластик их не отбирает. */
  done: boolean;
  /** Когда меняли. На двух компьютерах побеждает более свежий рисунок. */
  at: number;
}

export type Artbook = Record<string, ArtPage>;

export const EMPTY_ART_PAGE: ArtPage = { fills: {}, stickers: [], done: false, at: 0 };
export const MAX_PLACED = 25;

const PAGE_LIMIT = 40;
const REGION_LIMIT = 300;
const PAINT_LIMIT = 200;
const ID = /^[a-z0-9_]{1,40}$/;

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(max, Math.max(min, v)) * 100) / 100 : fallback;
const isIndex = (v: number, limit: number) => Number.isInteger(v) && v >= 0 && v < limit;

function sanitizePage(raw: unknown): ArtPage | null {
  if (!isObject(raw)) return null;
  const fills: ArtPage["fills"] = {};
  for (const [region, paint] of Object.entries(isObject(raw.fills) ? raw.fills : {})) {
    if (isIndex(Number(region), REGION_LIMIT) && typeof paint === "number" && isIndex(paint, PAINT_LIMIT)) {
      fills[region] = paint;
    }
  }
  const stickers = (Array.isArray(raw.stickers) ? raw.stickers : [])
    .filter((p): p is Record<string, unknown> & { id: string } => isObject(p) && typeof p.id === "string" && ID.test(p.id))
    .slice(0, MAX_PLACED)
    .map((p) => ({
      id: p.id,
      x: clamp(p.x, 0, 120, 60),
      y: clamp(p.y, 0, 90, 45),
      s: clamp(p.s, 0.5, 3, 1),
      r: clamp(p.r, -360, 360, 0),
    }));
  return { fills, stickers, done: raw.done === true, at: clamp(raw.at, 0, 8.64e15, 0) };
}

export function sanitizeArtbook(raw: unknown): Artbook {
  const out: Artbook = {};
  for (const [id, value] of Object.entries(isObject(raw) ? raw : {}).slice(0, PAGE_LIMIT)) {
    const page = ID.test(id) ? sanitizePage(value) : null;
    if (page) out[id] = page;
  }
  return out;
}

export function mergeArtbook(a: Artbook, b: Artbook): Artbook {
  const out = { ...a };
  for (const [id, page] of Object.entries(b)) {
    const mine = out[id];
    const newer = !mine || page.at > mine.at ? page : mine;
    out[id] = { ...newer, done: page.done || (mine?.done ?? false) };
  }
  return out;
}

/** За что дают наклейки художнику. */
export function artCounts(book: Artbook) {
  const pages = Object.values(book);
  return {
    started: pages.filter((p) => Object.keys(p.fills).length > 0).length,
    done: pages.filter((p) => p.done).length,
    colors: Math.max(0, ...pages.map((p) => new Set(Object.values(p.fills)).size)),
    placed: pages.reduce((n, p) => n + p.stickers.length, 0),
  };
}
