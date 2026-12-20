import {
  type ChainCategory,
  findClosestSuggestion,
  getDictionarySet,
  getNextChainLetter,
  isKnownWord,
  normalizeChainWord,
  PLAYABLE_LETTERS,
} from "./dictionary";

export const MAX_HEARTS = 3;
export const MAX_ATTEMPTS = 5;

export interface ChainPlayer {
  id: string;
  name: string;
  isBot?: boolean;
  hearts: number;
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

export interface ChainGameState {
  phase: ChainPhase;
  category: ChainCategory;
  players: [ChainPlayer, ChainPlayer];
  activePlayerIndex: 0 | 1;
  currentLetter: string;
  attemptsLeft: number;
  history: ChainHistoryEntry[];
  usedWords: string[];
  lastFeedback: ChainFeedback | null;
  winnerId: string | null;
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

export function pickRandomStartingLetter(
  category: ChainCategory = "all"
): string {
  const available = PLAYABLE_LETTERS.filter((l) =>
    hasAvailableWordsForLetter(l, category, [])
  );
  const pool = available.length > 0 ? available : PLAYABLE_LETTERS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createLobbyChainState(): ChainGameState {
  return {
    phase: "lobby",
    category: "all",
    players: [
      { id: "p1", name: "Игрок 1", hearts: MAX_HEARTS },
      { id: "p2", name: "Игрок 2", hearts: MAX_HEARTS },
    ],
    activePlayerIndex: 0,
    currentLetter: "К",
    attemptsLeft: MAX_ATTEMPTS,
    history: [],
    usedWords: [],
    lastFeedback: null,
    winnerId: null,
    finishReason: null,
  };
}

export function startChainMatch(params: StartChainMatchParams): ChainGameState {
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
  };
  const p1: ChainPlayer = {
    id: params.players[1].id,
    name: params.players[1].name.trim() || "Игрок 2",
    isBot: params.players[1].isBot,
    hearts: MAX_HEARTS,
  };
  const starter = params.startingPlayerIndex === 0 ? p0 : p1;

  return {
    phase: "playing",
    category: params.category,
    players: [p0, p1],
    activePlayerIndex: params.startingPlayerIndex,
    currentLetter: letter,
    attemptsLeft: MAX_ATTEMPTS,
    history: [],
    usedWords: [],
    lastFeedback: {
      kind: "info",
      text: `Начинает ${starter.name} — назови слово на букву «${letter}».`,
    },
    winnerId: null,
    finishReason: null,
  };
}

function consumeAttemptOnError(
  state: ChainGameState,
  reasonText: string
): ChainGameState {
  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activePlayer = state.players[activeIdx];
  const opponent = state.players[opponentIdx];
  const remainingAttempts = state.attemptsLeft - 1;

  if (remainingAttempts > 0) {
    return {
      ...state,
      attemptsLeft: remainingAttempts,
      lastFeedback: {
        kind: "error",
        text: `${reasonText} Осталось попыток: ${remainingAttempts} из ${MAX_ATTEMPTS}.`,
      },
    };
  }

  // Все 5 попыток исчерпаны -> сгорает 1 сердечко
  const nextHearts = activePlayer.hearts - 1;
  const updatedPlayers: [ChainPlayer, ChainPlayer] =
    activeIdx === 0
      ? [{ ...activePlayer, hearts: Math.max(0, nextHearts) }, opponent]
      : [opponent, { ...activePlayer, hearts: Math.max(0, nextHearts) }];

  if (nextHearts <= 0) {
    return {
      ...state,
      phase: "finished",
      players: updatedPlayers,
      attemptsLeft: 0,
      winnerId: opponent.id,
      finishReason: `У игрока ${activePlayer.name} закончились все сердечки после ${MAX_ATTEMPTS} неверных попыток.`,
      lastFeedback: {
        kind: "error",
        text: `${reasonText} Попытки и сердечки закончились!`,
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
    attemptsLeft: MAX_ATTEMPTS,
    lastFeedback: {
      kind: "skip",
      text: `${reasonText} Потрачены все ${MAX_ATTEMPTS} попыток — ${activePlayer.name} теряет 1 сердечко. Ходит ${opponent.name} на букву «${safeLetter}».`,
    },
  };
}

/** Проверяет введённое слово, списывает попытку/сердечко при ошибке или передаёт ход дальше. */
export function submitChainWord(
  state: ChainGameState,
  rawWord: string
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
  if (!/^[а-я]+$/.test(clean)) {
    return consumeAttemptOnError(
      state,
      "Используй только русские буквы без пробелов и цифр (проверь раскладку RU)."
    );
  }

  if (clean.length < 2) {
    return consumeAttemptOnError(
      state,
      "Слово слишком короткое — нужно минимум 2 буквы."
    );
  }

  // 2. Проверка первой буквы
  const requiredLower = state.currentLetter.toLowerCase();
  if (clean[0] !== requiredLower) {
    const typedUpper = clean[0].toUpperCase();
    return consumeAttemptOnError(
      state,
      `Слово должно начинаться на букву «${state.currentLetter}», а не на «${typedUpper}».`
    );
  }

  // 3. Запрет повтора уже использованных слов
  const usedSet = new Set(state.usedWords);
  if (usedSet.has(clean)) {
    return consumeAttemptOnError(
      state,
      `Слово «${clean}» уже было в этой игре — повторять нельзя!`
    );
  }

  // 4. Проверка орфографии по словарю категории
  if (!isKnownWord(clean, state.category)) {
    const suggestion = findClosestSuggestion(
      clean,
      state.currentLetter,
      state.category,
      usedSet
    );
    const reason = suggestion
      ? `Слова «${clean}» нет в словаре — возможно, ты имел в виду «${suggestion}»?`
      : `Слово «${clean}» написано с ошибкой или не подходит к выбранной теме.`;
    return consumeAttemptOnError(state, reason);
  }

  // Слово верное! Передаём ход сопернику на последнюю игровую букву
  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activePlayer = state.players[activeIdx];
  const opponent = state.players[opponentIdx];

  const nextUsedWords = [...state.usedWords, clean];
  const { letter: rawNextLetter, skippedEnding } = getNextChainLetter(clean);
  const { letter: nextLetter, replaced } = ensurePlayableLetter(
    rawNextLetter,
    state.category,
    nextUsedWords
  );

  const entry: ChainHistoryEntry = {
    word: clean,
    playerId: activePlayer.id,
    playerName: activePlayer.name,
    letterUsed: state.currentLetter,
    nextLetter,
  };

  let feedbackText = `Отлично, «${clean}»! Теперь ${opponent.name} называет слово на букву «${nextLetter}».`;
  if (skippedEnding && !replaced) {
    feedbackText = `Отлично, «${clean}»! На «${skippedEnding.toUpperCase()}» слов нет, поэтому ${opponent.name} ходит на «${nextLetter}».`;
  } else if (replaced) {
    feedbackText = `Отлично, «${clean}»! Все слова на «${rawNextLetter}» уже названы — продолжаем на «${nextLetter}».`;
  }

  return {
    ...state,
    activePlayerIndex: opponentIdx,
    currentLetter: nextLetter,
    attemptsLeft: MAX_ATTEMPTS,
    history: [...state.history, entry],
    usedWords: nextUsedWords,
    lastFeedback: {
      kind: "ok",
      text: feedbackText,
    },
  };
}

/** Пропуск слова: списывает 1 из 3 сердечек и передаёт ход сопернику. */
export function skipChainTurn(state: ChainGameState): ChainGameState {
  if (state.phase !== "playing") return state;

  const activeIdx = state.activePlayerIndex;
  const opponentIdx: 0 | 1 = activeIdx === 0 ? 1 : 0;
  const activePlayer = state.players[activeIdx];
  const opponent = state.players[opponentIdx];

  const nextHearts = activePlayer.hearts - 1;
  const updatedPlayers: [ChainPlayer, ChainPlayer] =
    activeIdx === 0
      ? [{ ...activePlayer, hearts: Math.max(0, nextHearts) }, opponent]
      : [opponent, { ...activePlayer, hearts: Math.max(0, nextHearts) }];

  if (nextHearts <= 0) {
    return {
      ...state,
      phase: "finished",
      players: updatedPlayers,
      attemptsLeft: 0,
      winnerId: opponent.id,
      finishReason: `У игрока ${activePlayer.name} закончились все ${MAX_HEARTS} сердечка.`,
      lastFeedback: {
        kind: "skip",
        text: `${activePlayer.name} пропустил слово и потратил последнее сердечко.`,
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
    attemptsLeft: MAX_ATTEMPTS,
    lastFeedback: {
      kind: "skip",
      text: `${activePlayer.name} пропустил ход (-1 сердечко, осталось ${nextHearts}). Ходит ${opponent.name} на букву «${safeLetter}».`,
    },
  };
}
