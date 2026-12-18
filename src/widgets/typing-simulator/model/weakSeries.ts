import {
  rankWeakKeys,
  type KeyLayout,
  type KeyStats,
  type WeakKey,
} from "@/entities/session";
import { EN_WORDS, RU_WORDS } from "./wordBank";

export interface WarmupSeries {
  text: string;
  /** Символы, на которых сделан акцент (пусто для общей разминки). */
  focus: string[];
  kind: "weak" | "general";
}

/** Сколько рядов уже открыто: 1 — домашний, 2 — +верхний, 3 — +нижний. */
export type OpenedRows = 1 | 2 | 3;

const ROWS: Record<KeyLayout, [string, string, string]> = {
  RU: ["фывапролджэ", "йцукенгшщзхъ", "ячсмитьбю"],
  EN: ["asdfghjkl", "qwertyuiop", "zxcvbnm"],
};
const VOWELS: Record<KeyLayout, string> = { RU: "аоеи", EN: "aeio" };
const TARGET_LENGTH = 76;

export type Rng = () => number;

export function openedRowsFromProgress(completedIds: readonly string[]): OpenedRows {
  const done = new Set(completedIds);
  if (done.has("typ_touch_bottom") || done.has("typ_exam_bottom")) return 3;
  if (done.has("typ_touch_top") || done.has("typ_exam_top")) return 2;
  return 1;
}

function pick<T>(list: readonly T[], rng: Rng): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

function shuffle<T>(list: readonly T[], rng: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function bank(layout: KeyLayout): string[] {
  return layout === "RU" ? RU_WORDS : EN_WORDS;
}

/** Слоги и пары вокруг одного символа: сначала короткие, потом чуть длиннее. */
function drillsFor(ch: string, layout: KeyLayout, rng: Rng): string[] {
  const vowels = VOWELS[layout];
  const v1 = pick([...vowels], rng);
  const v2 = pick([...vowels], rng);
  if (ch === "\n") return [layout === "RU" ? "да\nНет" : "go\nNo"];
  if (/\d/.test(ch)) return [`${ch}${ch} ${ch}${ch}`, `1${ch}2 ${ch}3`];
  const isLetter = ch.toLowerCase() !== ch.toUpperCase();
  if (isLetter) {
    const lower = ch.toLowerCase();
    const isUpper = ch !== lower;
    if (isUpper) return [`${ch}${v1}`, `${ch}${v2}`, `${ch}${v1}${lower}`];
    return [`${lower}${v1}`, `${v2}${lower}`, `${lower}${v2}${lower}`];
  }
  // знаки препинания и прочее: прицепляем к простым словам
  const w = layout === "RU" ? ["да", "нет", "кто"] : ["yes", "no", "who"];
  return [`${pick(w, rng)}${ch}`, `${pick(w, rng)}${ch}`];
}

function allowedChars(layout: KeyLayout, rows: OpenedRows): Set<string> {
  return new Set(ROWS[layout].slice(0, rows).join(""));
}

function wordsWithin(layout: KeyLayout, allowed: Set<string>): string[] {
  return bank(layout).filter(
    (w) => w.length >= 2 && w.length <= 7 && [...w].every((c) => allowed.has(c))
  );
}

function joinLimited(parts: string[], limit: number): string {
  let out = "";
  for (const part of parts) {
    const next = out ? `${out} ${part}` : part;
    if (next.length > limit) break;
    out = next;
  }
  return out;
}

/**
 * Короткая серия на ~60–90 секунд.
 * Есть слабые клавиши: сперва слоги и пары с ними, затем слова, где они встречаются.
 * Иначе — общая разминка по уже открытым рядам.
 */
export function buildWarmup(opts: {
  layout: KeyLayout;
  stats: KeyStats;
  rows: OpenedRows;
  rng?: Rng;
}): WarmupSeries {
  const { layout, stats, rows } = opts;
  const rng = opts.rng ?? Math.random;
  const weak: WeakKey[] = rankWeakKeys(stats, layout, 4);

  if (weak.length > 0) {
    const focus = weak.map((w) => w.ch);
    const drills = focus.flatMap((ch) => drillsFor(ch, layout, rng));
    const lowerFocus = focus.map((c) => c.toLowerCase());
    const words = shuffle(
      bank(layout).filter(
        (w) =>
          w.length >= 3 &&
          w.length <= 8 &&
          lowerFocus.some((c) => w.includes(c))
      ),
      rng
    );
    // знаки и цифры в слова не вшиты — для них слова добавляются из слогов и «обвязки»
    const filler = shuffle(wordsWithin(layout, allowedChars(layout, 3)), rng);
    const text = joinLimited(
      [...drills.slice(0, Math.min(drills.length, 8)), ...words, ...filler],
      TARGET_LENGTH
    );
    return { text, focus, kind: "weak" };
  }

  const allowed = allowedChars(layout, rows);
  const pool = shuffle(wordsWithin(layout, allowed), rng);
  const homeRow = ROWS[layout][0];
  const fallback = [homeRow.slice(0, 4), homeRow.slice(4, 8), homeRow.slice(2, 6)];
  const text = joinLimited([...pool, ...fallback], TARGET_LENGTH);
  return { text, focus: [], kind: "general" };
}
