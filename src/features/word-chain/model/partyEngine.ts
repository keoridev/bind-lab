import { letterAfter } from "./chainEngine";
import {
  type ChainCategory,
  findClosestSuggestion,
  isKnownWord,
  normalizeChainWord,
} from "./dictionary";

/**
 * Цепочка всем классом: ходят по кругу, у каждого хода своё время.
 * Не успел — минус жизнь, жизни кончились — вылет. Последний оставшийся побеждает.
 */
export const PARTY_MIN_PLAYERS = 2;
export const PARTY_TURN_OPTIONS = [10, 15, 20, 30] as const;
export const PARTY_LIVES_OPTIONS = [1, 2, 3] as const;
/** С каждым кругом времени меньше, иначе сильные игроки не закончат никогда. */
export const PARTY_ROUND_CUT_MS = 1_000;
export const PARTY_MIN_TURN_MS = 6_000;

export interface PartyPlayer {
  id: string;
  name: string;
  lives: number;
  words: number;
  /** Каким по счёту вылетел (1 — первым); null — ещё играет. */
  outOrder: number | null;
  /** Пропал со связи: столько жизней вернём, если войдёт снова. */
  livesBefore?: number;
}

export interface PartyWord {
  word: string;
  playerId: string;
}

export type PartyEvent =
  | { kind: "word"; playerId: string; word: string; skipped: string | null }
  | { kind: "miss" | "out" | "left" | "back"; playerId: string };

export interface PartyState {
  phase: "lobby" | "playing" | "finished";
  /** Номер партии: по нему одна победа не засчитывается дважды. */
  gameId: number;
  category: ChainCategory;
  turnMs: number;
  /** Игроки в порядке хода. */
  players: PartyPlayer[];
  turn: number;
  /** Сколько полных кругов уже прошло. */
  round: number;
  letter: string;
  words: PartyWord[];
  last: PartyEvent | null;
  turnStartedAtMs: number;
}

export function createPartyLobby(): PartyState {
  return {
    phase: "lobby",
    gameId: 0,
    category: "all",
    turnMs: 15_000,
    players: [],
    turn: 0,
    round: 0,
    letter: "К",
    words: [],
    last: null,
    turnStartedAtMs: 0,
  };
}

export function startParty(params: {
  players: readonly { id: string; name: string }[];
  letter: string;
  category: ChainCategory;
  turnMs: number;
  lives: number;
  gameId: number;
  nowMs: number;
}): PartyState {
  return {
    phase: "playing",
    gameId: params.gameId,
    category: params.category,
    turnMs: params.turnMs,
    players: params.players.map((p) => ({ ...p, lives: params.lives, words: 0, outOrder: null })),
    turn: 0,
    round: 0,
    letter: params.letter,
    words: [],
    last: null,
    turnStartedAtMs: params.nowMs,
  };
}

export const alivePlayers = (s: PartyState): PartyPlayer[] => s.players.filter((p) => p.outOrder === null);
export const activeParty = (s: PartyState): PartyPlayer | null =>
  s.phase === "playing" ? (s.players[s.turn] ?? null) : null;

/** Сколько времени на этот ход. */
export function turnLimitMs(s: PartyState): number {
  return Math.max(Math.min(PARTY_MIN_TURN_MS, s.turnMs), s.turnMs - s.round * PARTY_ROUND_CUT_MS);
}

/** Кто ходит после текущего: несколько имён вперёд. */
export function upcoming(s: PartyState, count: number): PartyPlayer[] {
  const out: PartyPlayer[] = [];
  for (let i = 1; i < s.players.length && out.length < count; i += 1) {
    const p = s.players[(s.turn + i) % s.players.length];
    if (p.outOrder === null) out.push(p);
  }
  return out;
}

function passTurn(s: PartyState, nowMs: number): PartyState {
  if (alivePlayers(s).length <= 1) return { ...s, phase: "finished", turnStartedAtMs: nowMs };
  let turn = s.turn;
  let round = s.round;
  do {
    turn += 1;
    if (turn >= s.players.length) {
      turn = 0;
      round += 1;
    }
  } while (s.players[turn].outOrder !== null);
  return { ...s, turn, round, turnStartedAtMs: nowMs };
}

/** Что не так со словом; null — слово подходит. За ошибку не вылетают: можно исправить, пока идёт время. */
export function partyWordProblem(s: PartyState, raw: string): string | null {
  const word = normalizeChainWord(raw);
  if (!word) return `Напиши слово на «${s.letter}»`;
  if (!/^[а-я]+( [а-я]+)*$/.test(word)) return "Пиши русскими буквами. Проверь раскладку";
  if (word.length < 2) return "Слишком короткое слово";
  if (word[0] !== s.letter.toLowerCase()) return `Нужна буква «${s.letter}»`;
  const used = new Set(s.words.map((w) => w.word));
  if (used.has(word)) return "Это слово уже было";
  if (!isKnownWord(word, s.category)) {
    const hint = findClosestSuggestion(word, s.letter, s.category, used);
    return hint ? `Может быть, «${hint}»?` : "Такого слова нет в словаре";
  }
  return null;
}

/**
 * Принимает слово. Есть ли оно в словаре, уже проверил компьютер игрока:
 * у ведущего большой словарь может ещё не загрузиться.
 */
export function answerParty(s: PartyState, playerId: string, raw: string, nowMs: number): PartyState {
  const player = activeParty(s);
  const word = normalizeChainWord(raw);
  if (
    !player ||
    player.id !== playerId ||
    word[0] !== s.letter.toLowerCase() ||
    s.words.some((w) => w.word === word)
  ) {
    return s;
  }
  const words = [...s.words, { word, playerId }];
  const { letter, skippedEnding } = letterAfter(word, s.category, words.map((w) => w.word));
  return passTurn(
    {
      ...s,
      players: s.players.map((p) => (p.id === playerId ? { ...p, words: p.words + 1 } : p)),
      words,
      letter,
      last: { kind: "word", playerId, word, skipped: skippedEnding },
    },
    nowMs,
  );
}

/** Время хода вышло или игрок ушёл из комнаты. */
export function missParty(s: PartyState, nowMs: number, left = false): PartyState {
  const player = activeParty(s);
  if (!player) return s;
  const lives = left ? 0 : player.lives - 1;
  const outOrder = lives > 0 ? null : s.players.filter((p) => p.outOrder !== null).length + 1;
  return passTurn(
    {
      ...s,
      players: s.players.map((p) => (p.id === player.id ? { ...p, lives, outOrder, ...(left ? { livesBefore: p.lives } : {}) } : p)),
      last: { kind: left ? "left" : outOrder === null ? "miss" : "out", playerId: player.id },
    },
    nowMs,
  );
}

/** Убирает тех, кого давно нет в комнате: победить может только тот, кто здесь. */
export function dropGone(s: PartyState, gone: ReadonlySet<string>, nowMs: number): PartyState {
  let next = s;
  for (const p of s.players) {
    if (p.outOrder !== null || !gone.has(p.id) || alivePlayers(next).length <= 1) continue;
    if (activeParty(next)?.id === p.id) {
      next = missParty(next, nowMs, true);
      continue;
    }
    const outOrder = next.players.filter((x) => x.outOrder !== null).length + 1;
    next = {
      ...next,
      players: next.players.map((x) => (x.id === p.id ? { ...x, lives: 0, outOrder, livesBefore: x.lives } : x)),
      last: { kind: "left", playerId: p.id },
    };
  }
  return next !== s && alivePlayers(next).length <= 1 ? { ...next, phase: "finished", turnStartedAtMs: nowMs } : next;
}

/** Вернулся после обрыва связи: снова в игре, с теми же жизнями. */
export function returnParty(s: PartyState, back: ReadonlySet<string>): PartyState {
  const returning = s.players.filter((p) => p.outOrder !== null && p.livesBefore && back.has(p.id));
  if (s.phase !== "playing" || returning.length === 0) return s;
  const stillOut = s.players
    .filter((p) => p.outOrder !== null && !returning.includes(p))
    .sort((a, b) => (a.outOrder ?? 0) - (b.outOrder ?? 0));
  return {
    ...s,
    players: s.players.map((p) =>
      returning.includes(p)
        ? { ...p, lives: p.livesBefore ?? 1, outOrder: null, livesBefore: undefined }
        : { ...p, outOrder: p.outOrder === null ? null : stillOut.indexOf(p) + 1 },
    ),
    last: { kind: "back", playerId: returning[0].id },
  };
}

/** Места: победитель, потом те, кто продержался дольше. */
export function partyPlaces(s: PartyState): PartyPlayer[] {
  return [...s.players].sort(
    (a, b) => (b.outOrder ?? Infinity) - (a.outOrder ?? Infinity) || b.words - a.words,
  );
}
