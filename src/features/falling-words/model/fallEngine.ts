import { getWordPack, type WordPackId } from "@/features/word-duel";

/** Падающие слова. Чистая логика: время приходит снаружи, поэтому её легко проверить. */
export type FallPackId = "letters" | WordPackId;
export type FallSpeedId = "calm" | "normal" | "storm";
/** Обычный парашют, снежинка (замедляет всё) и звезда (ловит всё сразу). */
export type DropKind = "word" | "freeze" | "star";

export interface FallSpeed {
  id: FallSpeedId;
  title: string;
  /** Секунд до земли в начале игры. */
  fallSec: number;
  /** Пауза между словами в начале игры. */
  gapSec: number;
}

export const FALL_SPEEDS: readonly FallSpeed[] = [
  { id: "calm", title: "Спокойно", fallSec: 15, gapSec: 3.2 },
  { id: "normal", title: "Обычно", fallSec: 11, gapSec: 2.3 },
  { id: "storm", title: "Буря", fallSec: 7.5, gapSec: 1.5 },
];

export const FALL_LIVES = 3;
export const LEVEL_EVERY = 10;
export const FREEZE_SEC = 4;
export const MAX_DROPS = 7;
const MAX_LEVEL = 12;
const LETTERS = [..."фывапролджэйцукенгшщзхячсмитьбю"];

export interface Drop {
  id: number;
  word: string;
  kind: DropKind;
  /** Дорожка: соседние слова не налезают друг на друга. */
  lane: number;
  /** 0 — наверху, 1 — на земле. */
  y: number;
}

export type FallEffect =
  | { kind: "caught" | "landed"; drop: Drop }
  | { kind: "wrong" }
  | { kind: "level"; level: number };

export interface FallState {
  phase: "playing" | "finished";
  pack: FallPackId;
  speed: FallSpeed;
  /** Сколько дорожек помещается на экране. */
  lanes: number;
  drops: Drop[];
  /** Слово, которое сейчас печатают. */
  targetId: number | null;
  typed: number;
  lives: number;
  score: number;
  combo: number;
  bestCombo: number;
  caught: number;
  hits: number;
  misses: number;
  /** Верные и ошибочные нажатия по буквам — для «слабых клавиш». */
  keys: Record<string, { hits: number; misses: number }>;
  /** Какие слова упали: их стоит повторить. */
  lost: string[];
  level: number;
  freezeLeft: number;
  sinceSpawn: number;
  spawned: number;
  playedSec: number;
}

export function startFall(pack: FallPackId, speedId: FallSpeedId, lanes = 5): FallState {
  const speed = FALL_SPEEDS.find((s) => s.id === speedId) ?? FALL_SPEEDS[0];
  return {
    phase: "playing",
    pack,
    speed,
    lanes,
    drops: [],
    targetId: null,
    typed: 0,
    lives: FALL_LIVES,
    score: 0,
    combo: 0,
    bestCombo: 0,
    caught: 0,
    hits: 0,
    misses: 0,
    keys: {},
    lost: [],
    level: 1,
    freezeLeft: 0,
    // Первое слово появляется сразу
    sinceSpawn: 100,
    spawned: 0,
    playedSec: 0,
  };
}

export function fallWords(pack: FallPackId): readonly string[] {
  return pack === "letters" ? LETTERS : getWordPack(pack).words;
}

export function fallLang(pack: FallPackId): "RU" | "EN" {
  return pack === "letters" ? "RU" : getWordPack(pack).lang;
}

/** Множитель очков: каждые 5 слов подряд прибавляют единицу, но не больше пяти. */
export function comboFactor(combo: number): number {
  return Math.min(5, 1 + Math.floor(combo / 5));
}

const fallSec = (s: FallState) => s.speed.fallSec * 0.92 ** (s.level - 1);
const gapSec = (s: FallState) => Math.max(0.7, s.speed.gapSec * 0.93 ** (s.level - 1));
const first = (word: string) => word[0].toLowerCase().replace("ё", "е");

function spawn(s: FallState, random: () => number): FallState {
  // Первые буквы на экране разные: по первой нажатой букве понятно, какое слово печатают
  const taken = new Set(s.drops.map((d) => first(d.word)));
  const words = fallWords(s.pack).filter((w) => !taken.has(first(w)));
  const free = Array.from({ length: s.lanes }, (_, i) => i).filter(
    (lane) => !s.drops.some((d) => d.lane === lane && d.y < 0.3),
  );
  if (words.length === 0 || free.length === 0) return s;
  const n = s.spawned + 1;
  const kind: DropKind = n % 17 === 0 ? "star" : n % 11 === 0 ? "freeze" : "word";
  const drop: Drop = {
    id: n,
    word: words[Math.floor(random() * words.length)],
    kind,
    lane: free[Math.floor(random() * free.length)],
    y: 0,
  };
  return { ...s, drops: [...s.drops, drop], spawned: n, sinceSpawn: 0 };
}

export interface FallStep {
  state: FallState;
  effects: FallEffect[];
}

export function tickFall(s: FallState, dtSec: number, random: () => number = Math.random): FallStep {
  if (s.phase !== "playing") return { state: s, effects: [] };
  const effects: FallEffect[] = [];
  const slow = s.freezeLeft > 0 ? 0.25 : 1;
  let next: FallState = {
    ...s,
    drops: s.drops.map((d) => ({ ...d, y: d.y + (dtSec * slow) / fallSec(s) })),
    freezeLeft: Math.max(0, s.freezeLeft - dtSec),
    sinceSpawn: s.sinceSpawn + dtSec * slow,
    playedSec: s.playedSec + dtSec,
  };
  const landed = next.drops.filter((d) => d.y >= 1);
  if (landed.length > 0) {
    for (const drop of landed) effects.push({ kind: "landed", drop });
    const lives = Math.max(0, next.lives - landed.length);
    const lostTarget = landed.some((d) => d.id === next.targetId);
    next = {
      ...next,
      drops: next.drops.filter((d) => d.y < 1),
      lives,
      combo: 0,
      lost: [...next.lost, ...landed.map((d) => d.word)],
      targetId: lostTarget ? null : next.targetId,
      typed: lostTarget ? 0 : next.typed,
      phase: lives === 0 ? "finished" : "playing",
    };
    if (lives === 0) return { state: { ...next, drops: [], targetId: null }, effects };
  }
  // Пусто на экране — не заставляем ждать
  if (next.drops.length < MAX_DROPS && (next.sinceSpawn >= gapSec(next) || next.drops.length === 0)) {
    next = spawn(next, random);
  }
  return { state: next, effects };
}

function countKey(s: FallState, ch: string, ok: boolean): FallState["keys"] {
  const prev = s.keys[ch] ?? { hits: 0, misses: 0 };
  return { ...s.keys, [ch]: { hits: prev.hits + (ok ? 1 : 0), misses: prev.misses + (ok ? 0 : 1) } };
}

function catchDrops(s: FallState, drops: Drop[]): FallStep {
  const effects: FallEffect[] = drops.map((drop) => ({ kind: "caught", drop }));
  const ids = new Set(drops.map((d) => d.id));
  const combo = s.combo + drops.length;
  const points = drops.reduce((n, d) => n + Math.max(2, d.word.length) * 5, 0) * comboFactor(s.combo);
  const caught = s.caught + drops.length;
  const level = Math.min(MAX_LEVEL, 1 + Math.floor(caught / LEVEL_EVERY));
  if (level > s.level) effects.push({ kind: "level", level });
  return {
    state: {
      ...s,
      drops: s.drops.filter((d) => !ids.has(d.id)),
      targetId: null,
      typed: 0,
      combo,
      bestCombo: Math.max(s.bestCombo, combo),
      caught,
      level,
      score: s.score + points,
      freezeLeft: drops[0].kind === "freeze" ? FREEZE_SEC : s.freezeLeft,
    },
    effects,
  };
}

/** Нажатая буква. Регистр прощаем: в игре важна скорость. */
export function typeFall(s: FallState, raw: string): FallStep {
  if (s.phase !== "playing" || raw.trim() === "") return { state: s, effects: [] };
  const ch = raw.toLowerCase().replace("ё", "е");
  const target =
    s.drops.find((d) => d.id === s.targetId) ??
    s.drops.filter((d) => first(d.word) === ch).sort((a, b) => b.y - a.y)[0];
  const typed = s.targetId === null ? 0 : s.typed;
  const need = target?.word[typed]?.toLowerCase().replace("ё", "е");
  if (!target || need !== ch) {
    return {
      state: {
        ...s,
        misses: s.misses + 1,
        combo: 0,
        // Ошибкой считаем нужную букву, а не ту, что нажата случайно
        keys: need ? countKey(s, need, false) : s.keys,
      },
      effects: [{ kind: "wrong" }],
    };
  }
  const hit: FallState = { ...s, hits: s.hits + 1, keys: countKey(s, ch, true), targetId: target.id, typed: typed + 1 };
  if (typed + 1 < target.word.length) return { state: hit, effects: [] };
  // Звезда ловит вместе с собой всё, что на экране
  return catchDrops(hit, target.kind === "star" ? [target, ...hit.drops.filter((d) => d.id !== target.id)] : [target]);
}

/** Backspace или Esc: передумать и взять другое слово. */
export function releaseFall(s: FallState): FallState {
  return s.targetId === null ? s : { ...s, targetId: null, typed: 0 };
}

export function fallAccuracy(s: FallState): number {
  const all = s.hits + s.misses;
  return all === 0 ? 100 : Math.round((s.hits / all) * 100);
}

/** Букв в минуту. */
export function fallCpm(s: FallState): number {
  return s.playedSec < 1 ? 0 : Math.round((s.hits / s.playedSec) * 60);
}
