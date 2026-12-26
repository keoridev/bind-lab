import {
  type ChainCategory,
  findClosestSuggestion,
  getDictionarySet,
  getNextChainLetters,
  isKnownWord,
  normalizeChainWord,
  PLAYABLE_LETTERS,
} from "./dictionary";

export const MAX_HEARTS = 3;
export const MAX_ATTEMPTS = 5;
export const DEFAULT_INITIAL_TIME_MS = 90_000;
export const ERROR_TIME_PENALTY_MS = 3_000;

export interface ChainPlayer {
  id: string;
  name: string;
  isBot?: boolean;
  hearts: number;
  /** Попытки на ВСЮ игру (5 на весь матч, не сбрасываются после хода) */
  attemptsLeft: number;
  /** Оставшееся личное время игрока в мс (шахматные часы) */
  timeLeftMs: number;
  /** Сколько верных слов написал этот игрок */
  wordsCount: number;
}

export interface ChainHistoryEntry {
  word: string;
  playerId: string;
  playerName: string;
  letterUsed: string;
  nextLetter: string;
}

export type ChainFeedbackKind = "info" | "ok" | "error" | "skip";

export interface ChainFeedback {
  kind: ChainFeedbackKind;
  text: string;
}

export type ChainPhase = "lobby" | "playing" | "finished";
export type ChainFinishKind = "attempts" | "time" | "hearts";

export interface ChainGameState {
  phase: ChainPhase;
  category: ChainCategory;
  players: [ChainPlayer, ChainPlayer];
  activePlayerIndex: 0 | 1;
  currentLetter: string;
  /** Зеркало оставшихся попыток текущего активного игрока */
  attemptsLeft: number;
  initialTimeMs: number;
  /** Timestamp (Date.now()) начала текущего отсчёта активного игрока */
  turnStartedAtMs: number;
  history: ChainHistoryEntry[];
  usedWords: string[];
  lastFeedback: ChainFeedback | null;
  winnerId: string | null;
  loserId: string | null;
  finishKind: ChainFinishKind | null;
  finishReason: string | null;
}

export interface StartChainMatchParams {
  players: [
    { id: string; name: string; isBot?: boolean },
    { id: string; name: string; isBot?: boolean },
  ];
  startingLetter: string;
  startingPlayerIndex: 0 | 1;
  category: ChainCategory;
  initialTimeMs?: number;
  nowMs?: number;
}

/** Проверяет, остались ли в словаре доступные слова на указанную букву. */
export function hasAvailableWordsForLetter(
  letter: string,
  category: ChainCategory,
  usedWords: Iterable<string>
): boolean {
  const used = new Set(usedWords);
  const prefix = letter.toLowerCase();
  for (const word of getDictionarySet(category)) {
    if (word.startsWith(prefix) && !used.has(word)) {
      return true;
    }
  }
  return false;
}

/** Подбирает живую букву, если на текущую в узкой категории закончились все слова. */
function ensurePlayableLetter(
  preferredLetter: string,
  category: ChainCategory,
  usedWords: Iterable<string>
): { letter: string; replaced: boolean } {
  const normalized = preferredLetter.trim().toUpperCase().replace(/Ё/g, "Е");
  const base = PLAYABLE_LETTERS.includes(normalized) ? normalized : "К";
  if (hasAvailableWordsForLetter(base, category, usedWords)) {
    return { letter: base, replaced: false };
  }
  for (const candidate of PLAYABLE_LETTERS) {
    if (hasAvailableWordsForLetter(candidate, category, usedWords)) {
      return { letter: candidate, replaced: true };
    }
  }
  return { letter: base, replaced: false };
}

/** На какую букву ходить после слова. */
export function letterAfter(
  word: string,
  category: ChainCategory,
  usedWords: Iterable<string>
): { letter: string; rawLetter: string; skippedEnding: string | null } {
  const used = [...usedWords];
  const { letters, skippedEnding } = getNextChainLetters(word, category);
  // Все слова на букву названы — берём предыдущую букву этого же слова
  const { letter } = ensurePlayableLetter(
    letters.find((l) => hasAvailableWordsForLetter(l, category, used)) ?? letters[0],
    category,
    used
  );
  return { letter, rawLetter: letters[0], skippedEnding };
}

export function pickRandomStartingLetter(
  category: ChainCategory = "all"
): string {
  const words = [...getDictionarySet(category)];
  // С редкой буквы («Я» в странах) начинать неинтересно
  const available = PLAYABLE_LETTERS.filter(
    (l) => words.filter((w) => w.startsWith(l.toLowerCase())).length >= 3
  );
  const pool = available.length > 0 ? available : PLAYABLE_LETTERS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createLobbyChainState(): ChainGameState {
  return {
    phase: "lobby",
    category: "all",
    players: [
      {
        id: "p1",
        name: "Игрок 1",
        hearts: MAX_HEARTS,
        attemptsLeft: MAX_ATTEMPTS,
        timeLeftMs: DEFAULT_INITIAL_TIME_MS,
        wordsCount: 0,
      },
      {
        id: "p2",
        name: "Игрок 2",
        hearts: MAX_HEARTS,
        attemptsLeft: MAX_ATTEMPTS,
        timeLeftMs: DEFAULT_INITIAL_TIME_MS,
        wordsCount: 0,
      },
    ],
    activePlayerIndex: 0,
    currentLetter: "К",
    attemptsLeft: MAX_ATTEMPTS,
    initialTimeMs: DEFAULT_INITIAL_TIME_MS,
    turnStartedAtMs: 0,
    history: [],
    usedWords: [],
    lastFeedback: null,
    winnerId: null,
    loserId: null,
    finishKind: null,
    finishReason: null,
  };
}

export function startChainMatch(params: StartChainMatchParams): ChainGameState {
  const initialTimeMs = params.initialTimeMs ?? DEFAULT_INITIAL_TIME_MS;
  const nowMs = params.nowMs ?? Date.now();
  const { letter } = ensurePlayableLetter(
    params.startingLetter,
    params.category,
    []
  );

  const p0: ChainPlayer = {
    id: params.players[0].id,
    name: params.players[0].name.trim() || "Игрок 1",
    isBot: params.players[0].isBot,
    hearts: MAX_HEARTS,
    attemptsLeft: MAX_ATTEMPTS,
    timeLeftMs: initialTimeMs,
    wordsCount: 0,
  };
  const p1: ChainPlayer = {
    id: params.players[1].id,
    name: params.players[1].name.trim() || "Игрок 2",
    isBot: params.players[1].isBot,
    hearts: MAX_HEARTS,
    attemptsLeft: MAX_ATTEMPTS,
    timeLeftMs: initialTimeMs,
    wordsCount: 0,
  };
  const starter = params.startingPlayerIndex === 0 ? p0 : p1;

  return {
    phase: "playing",
    category: params.category,
    players: [p0, p1],
    activePlayerIndex: params.startingPlayerIndex,
    currentLetter: letter,
    attemptsLeft: MAX_ATTEMPTS,
    initialTimeMs,
    turnStartedAtMs: nowMs,
    history: [],
    usedWords: [],
    lastFeedback: {
      kind: "info",
      text: `Начинает ${starter.name} — назови слово на букву «${letter}».`,
    },
    winnerId: null,
    loserId: null,
    finishKind: null,
    finishReason: null,
  };
}

function setPlayerPair(
  activeIdx: 0 | 1,
  active: ChainPlayer,
  opponent: ChainPlayer
): [ChainPlayer, ChainPlayer] {
  return activeIdx === 0 ? [active, opponent] : [opponent, active];
}

/**
 * Завершение игры по истечении времени у активного игрока.
 * Побеждает тот, кто написал БОЛЬШЕ слов; при равенстве слов побеждает соперник, у которого осталось время.
 */
export function expireChainTime(state: ChainGameState): ChainGameState {
  if (state.phase !== "playing") return state;

  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const flaggedPlayer: ChainPlayer = {
    ...state.players[activeIdx],
    timeLeftMs: 0,
  };
  const otherPlayer = state.players[opponentIdx];
  const updatedPlayers = setPlayerPair(activeIdx, flaggedPlayer, otherPlayer);

  let winner: ChainPlayer;
  let loser: ChainPlayer;
  let reason: string;

  if (flaggedPlayer.wordsCount > otherPlayer.wordsCount) {
    winner = flaggedPlayer;
    loser = otherPlayer;
    reason = `Время кончилось у игрока ${winner.name}, но слов больше: ${winner.wordsCount} против ${loser.wordsCount}.`;
  } else if (otherPlayer.wordsCount > flaggedPlayer.wordsCount) {
    winner = otherPlayer;
    loser = flaggedPlayer;
    reason = `Время кончилось у игрока ${loser.name}. Счёт по словам ${winner.wordsCount} : ${loser.wordsCount}.`;
  } else {
    winner = otherPlayer;
    loser = flaggedPlayer;
    reason = `Слов поровну, ${winner.wordsCount} : ${loser.wordsCount}, но время кончилось у игрока ${loser.name}.`;
  }

  return {
    ...state,
    phase: "finished",
    players: updatedPlayers,
    attemptsLeft: flaggedPlayer.attemptsLeft,
    winnerId: winner.id,
    loserId: loser.id,
    finishKind: "time",
    finishReason: reason,
    lastFeedback: {
      kind: "skip",
      text: reason,
    },
  };
}

function consumeAttemptOnError(
  state: ChainGameState,
  reasonText: string,
  nowMs: number
): ChainGameState {
  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activePlayer = state.players[activeIdx];
  const opponent = state.players[opponentIdx];

  const elapsedMs =
    state.turnStartedAtMs > 0 ? Math.max(0, nowMs - state.turnStartedAtMs) : 0;
  const nextTimeLeftMs = Math.max(
    0,
    activePlayer.timeLeftMs - elapsedMs - ERROR_TIME_PENALTY_MS
  );
  const remainingAttempts = Math.max(0, activePlayer.attemptsLeft - 1);

  const updatedActive: ChainPlayer = {
    ...activePlayer,
    attemptsLeft: remainingAttempts,
    timeLeftMs: nextTimeLeftMs,
  };
  const updatedPlayers = setPlayerPair(activeIdx, updatedActive, opponent);

  // Если закончились все 5 попыток на игру — игрок сразу проигрывает
  if (remainingAttempts <= 0) {
    return {
      ...state,
      phase: "finished",
      players: updatedPlayers,
      attemptsLeft: 0,
      turnStartedAtMs: nowMs,
      winnerId: opponent.id,
      loserId: activePlayer.id,
      finishKind: "attempts",
      finishReason: `У игрока ${activePlayer.name} закончились все ${MAX_ATTEMPTS} попыток на игру.`,
      lastFeedback: {
        kind: "error",
        text: `${reasonText} Потрачены все ${MAX_ATTEMPTS} попыток — игра окончена!`,
      },
    };
  }

  // Если штраф времени обнулил часы игрока — финиш по времени (сравниваем количество слов)
  if (nextTimeLeftMs <= 0) {
    return expireChainTime({
      ...state,
      players: updatedPlayers,
      attemptsLeft: remainingAttempts,
      turnStartedAtMs: nowMs,
    });
  }

  const penaltySec = Math.round(ERROR_TIME_PENALTY_MS / 1000);

  return {
    ...state,
    players: updatedPlayers,
    attemptsLeft: remainingAttempts,
    turnStartedAtMs: nowMs,
    lastFeedback: {
      kind: "error",
      text: `${reasonText} Штраф −${penaltySec} сек · осталось попыток на игру: ${remainingAttempts} из ${MAX_ATTEMPTS}.`,
    },
  };
}

/**
 * Проверяет введённое слово:
 * - при верном слове останавливает таймер текущего игрока, прибавляет ему +1 слово и запускает таймер соперника;
 * - при ошибке списывает 1 из 5 попыток на всю игру и штрафует таймер на −3 секунды.
 */
export function submitChainWord(
  state: ChainGameState,
  rawWord: string,
  nowMs: number = Date.now()
): ChainGameState {
  if (state.phase !== "playing") return state;

  const trimmed = rawWord.trim();
  if (trimmed.length === 0) {
    return {
      ...state,
      lastFeedback: {
        kind: "info",
        text: `Введи слово на букву «${state.currentLetter}».`,
      },
    };
  }

  const clean = normalizeChainWord(trimmed);

  // 1. Проверка раскладки и символов
  if (!/^[а-я]+( [а-я]+)*$/.test(clean)) {
    return consumeAttemptOnError(
      state,
      "Пиши только русскими буквами (проверь раскладку RU).",
      nowMs
    );
  }

  if (clean.length < 2) {
    return consumeAttemptOnError(
      state,
      "Слово слишком короткое — нужно минимум 2 буквы.",
      nowMs
    );
  }

  // 2. Проверка первой буквы
  const requiredLower = state.currentLetter.toLowerCase();
  if (clean[0] !== requiredLower) {
    const typedUpper = clean[0].toUpperCase();
    return consumeAttemptOnError(
      state,
      `Слово должно начинаться на букву «${state.currentLetter}», а не на «${typedUpper}».`,
      nowMs
    );
  }

  // 3. Запрет повтора уже использованных слов
  const usedSet = new Set(state.usedWords);
  if (usedSet.has(clean)) {
    return consumeAttemptOnError(
      state,
      `Слово «${clean}» уже было в этой игре — повторять нельзя!`,
      nowMs
    );
  }

  // 4. Проверка по словарю
  if (!isKnownWord(clean, state.category)) {
    const suggestion = findClosestSuggestion(
      clean,
      state.currentLetter,
      state.category,
      usedSet
    );
    const reason = suggestion
      ? `Слова «${clean}» нет в словаре — возможно, «${suggestion}»?`
      : `Слова «${clean}» нет в словаре — проверь написание.`;
    return consumeAttemptOnError(state, reason, nowMs);
  }

  // Слово верное! Останавливаем таймер текущего игрока и запускаем часы соперника
  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activePlayer = state.players[activeIdx];
  const opponent = state.players[opponentIdx];

  const elapsedMs =
    state.turnStartedAtMs > 0 ? Math.max(0, nowMs - state.turnStartedAtMs) : 0;
  const frozenTimeMs = Math.max(100, activePlayer.timeLeftMs - elapsedMs);

  const updatedActive: ChainPlayer = {
    ...activePlayer,
    timeLeftMs: frozenTimeMs,
    wordsCount: activePlayer.wordsCount + 1,
  };
  const updatedPlayers = setPlayerPair(activeIdx, updatedActive, opponent);

  const nextUsedWords = [...state.usedWords, clean];
  const {
    letter: nextLetter,
    rawLetter: rawNextLetter,
    skippedEnding,
  } = letterAfter(clean, state.category, nextUsedWords);
  const replaced = nextLetter !== rawNextLetter;

  const entry: ChainHistoryEntry = {
    word: clean,
    playerId: activePlayer.id,
    playerName: activePlayer.name,
    letterUsed: state.currentLetter,
    nextLetter,
  };

  let feedbackText = `Отлично, «${clean}»! Таймер остановлен — теперь ходит ${opponent.name} на букву «${nextLetter}».`;
  if (skippedEnding && !replaced) {
    feedbackText = `Отлично, «${clean}»! «${skippedEnding.toUpperCase()}» пропускаем, ${opponent.name} ходит на «${nextLetter}».`;
  } else if (replaced) {
    feedbackText = `Отлично, «${clean}»! Все слова на «${rawNextLetter}» уже названы — продолжаем на «${nextLetter}».`;
  }

  return {
    ...state,
    players: updatedPlayers,
    activePlayerIndex: opponentIdx,
    currentLetter: nextLetter,
    // Попытки следующего игрока — его личные оставшиеся попытки на игру!
    attemptsLeft: opponent.attemptsLeft,
    turnStartedAtMs: nowMs,
    history: [...state.history, entry],
    usedWords: nextUsedWords,
    lastFeedback: {
      kind: "ok",
      text: feedbackText,
    },
  };
}

/** Пропуск слова: списывает 1 из 3 сердечек, останавливает таймер игрока и передаёт ход сопернику. */
export function skipChainTurn(
  state: ChainGameState,
  nowMs: number = Date.now()
): ChainGameState {
  if (state.phase !== "playing") return state;

  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activePlayer = state.players[activeIdx];
  const opponent = state.players[opponentIdx];

  const elapsedMs =
    state.turnStartedAtMs > 0 ? Math.max(0, nowMs - state.turnStartedAtMs) : 0;
  const frozenTimeMs = Math.max(100, activePlayer.timeLeftMs - elapsedMs);
  const nextHearts = activePlayer.hearts - 1;

  const updatedActive: ChainPlayer = {
    ...activePlayer,
    hearts: Math.max(0, nextHearts),
    timeLeftMs: frozenTimeMs,
  };
  const updatedPlayers = setPlayerPair(activeIdx, updatedActive, opponent);

  if (nextHearts <= 0) {
    return {
      ...state,
      phase: "finished",
      players: updatedPlayers,
      attemptsLeft: updatedActive.attemptsLeft,
      turnStartedAtMs: nowMs,
      winnerId: opponent.id,
      loserId: activePlayer.id,
      finishKind: "hearts",
      finishReason: `У игрока ${activePlayer.name} закончились все ${MAX_HEARTS} сердечка на пропуск.`,
      lastFeedback: {
        kind: "skip",
        text: `${activePlayer.name}: пропуск хода, сердечек больше нет.`,
      },
    };
  }

  const { letter: safeLetter } = ensurePlayableLetter(
    state.currentLetter,
    state.category,
    state.usedWords
  );

  return {
    ...state,
    players: updatedPlayers,
    activePlayerIndex: opponentIdx,
    currentLetter: safeLetter,
    attemptsLeft: opponent.attemptsLeft,
    turnStartedAtMs: nowMs,
    lastFeedback: {
      kind: "skip",
      text: `${activePlayer.name}: пропуск хода (−1 сердечко, осталось ${nextHearts}). Ходит ${opponent.name} на букву «${safeLetter}».`,
    },
  };
}
