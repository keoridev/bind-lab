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
  /** Почему больше не ходит; null — ещё в игре. */
  out: ChainFinishKind | null;
  /** Каким по счёту выбыл (1 — первым). */
  outOrder: number | null;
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
export type ChainFinishKind = "attempts" | "time" | "hearts" | "left";

export interface ChainGameState {
  phase: ChainPhase;
  category: ChainCategory;
  /** Все, кто играет, в порядке хода: двое, трое или весь класс. */
  players: ChainPlayer[];
  activePlayerIndex: number;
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
  players: readonly { id: string; name: string; isBot?: boolean }[];
  startingLetter: string;
  startingPlayerIndex: number;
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

function newPlayer(
  player: { id: string; name: string; isBot?: boolean },
  index: number,
  timeLeftMs: number
): ChainPlayer {
  return {
    id: player.id,
    name: player.name.trim() || `Игрок ${index + 1}`,
    isBot: player.isBot,
    hearts: MAX_HEARTS,
    attemptsLeft: MAX_ATTEMPTS,
    timeLeftMs,
    wordsCount: 0,
    out: null,
    outOrder: null,
  };
}

export function createLobbyChainState(): ChainGameState {
  return {
    phase: "lobby",
    category: "all",
    players: ["p1", "p2"].map((id, i) => newPlayer({ id, name: "" }, i, DEFAULT_INITIAL_TIME_MS)),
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
  const { letter } = ensurePlayableLetter(params.startingLetter, params.category, []);
  const players = params.players.map((p, i) => newPlayer(p, i, initialTimeMs));
  return {
    ...createLobbyChainState(),
    phase: "playing",
    category: params.category,
    players,
    activePlayerIndex: params.startingPlayerIndex,
    currentLetter: letter,
    initialTimeMs,
    turnStartedAtMs: params.nowMs ?? Date.now(),
    lastFeedback: {
      kind: "info",
      text: `Начинает ${players[params.startingPlayerIndex].name} — назови слово на букву «${letter}».`,
    },
  };
}

/** Кто ходит после игрока: выбывших пропускаем. */
function nextIndex(players: readonly ChainPlayer[], from: number): number {
  for (let i = 1; i < players.length; i += 1) {
    const index = (from + i) % players.length;
    if (players[index].out === null) return index;
  }
  return from;
}

/** Через сколько ходов очередь игрока (0 — ходит сейчас); null — он не играет. */
export function turnsUntil(state: ChainGameState, playerId: string): number | null {
  let steps = 0;
  for (let i = 0; i < state.players.length; i += 1) {
    const player = state.players[(state.activePlayerIndex + i) % state.players.length];
    if (player.id === playerId) return player.out === null ? steps : null;
    if (player.out === null) steps += 1;
  }
  return null;
}

/**
 * Места: у кого больше слов, тот выше; поровну — выше тот, кто продержался дольше.
 * Кто потратил все попытки или пропуски либо ушёл, стоит после остальных.
 */
export function chainPlaces(state: ChainGameState): ChainPlayer[] {
  const failed = (p: ChainPlayer) => Number(p.out !== null && p.out !== "time");
  return [...state.players].sort(
    (a, b) =>
      failed(a) - failed(b) ||
      b.wordsCount - a.wordsCount ||
      (b.outOrder ?? state.players.length) - (a.outOrder ?? state.players.length)
  );
}

const OUT_TEXT: Record<ChainFinishKind, string> = {
  time: "время кончилось",
  attempts: "попыток больше нет",
  hearts: "пропусков больше нет",
  left: "выходит из игры",
};

function duelFinishReason(kind: ChainFinishKind, winner: ChainPlayer, loser: ChainPlayer): string {
  const score = `${winner.wordsCount} : ${loser.wordsCount}`;
  switch (kind) {
    case "attempts":
      return `У игрока ${loser.name} закончились все ${MAX_ATTEMPTS} попыток на игру.`;
    case "hearts":
      return `У игрока ${loser.name} закончились все ${MAX_HEARTS} сердечка на пропуск.`;
    case "left":
      return `${loser.name} выходит из игры.`;
    case "time":
      if (winner.out === "time") {
        return `Время кончилось у игрока ${winner.name}, но слов больше: ${winner.wordsCount} против ${loser.wordsCount}.`;
      }
      return winner.wordsCount > loser.wordsCount
        ? `Время кончилось у игрока ${loser.name}. Счёт по словам ${score}.`
        : `Слов поровну, ${score}, но время кончилось у игрока ${loser.name}.`;
  }
}

/** Игрок выбывает. Остался один — партия окончена, иначе ходит следующий. */
function eliminate(
  state: ChainGameState,
  player: ChainPlayer,
  kind: ChainFinishKind,
  nowMs: number
): ChainGameState {
  const outOrder = state.players.filter((p) => p.out !== null).length + 1;
  const players = state.players.map((p) => (p.id === player.id ? { ...player, out: kind, outOrder } : p));
  const outText = kind === "left" ? `${player.name} выходит из игры.` : `${player.name} выбывает: ${OUT_TEXT[kind]}.`;

  if (players.filter((p) => p.out === null).length <= 1) {
    const places = chainPlaces({ ...state, players });
    const [winner, second] = places;
    const reason =
      players.length === 2
        ? duelFinishReason(kind, winner, second)
        : winner.wordsCount === second.wordsCount
          ? "Слов поровну, решило время."
          : "Победа по числу слов.";
    return {
      ...state,
      phase: "finished",
      players,
      attemptsLeft: player.attemptsLeft,
      turnStartedAtMs: nowMs,
      winnerId: winner.id,
      loserId: places[places.length - 1].id,
      finishKind: kind,
      finishReason: reason,
      lastFeedback: { kind: "skip", text: reason },
    };
  }

  // Выбыл не тот, кто сейчас ходит: его ход не прерываем
  if (state.players[state.activePlayerIndex].id !== player.id) {
    return { ...state, players, lastFeedback: { kind: "skip", text: outText } };
  }

  const activePlayerIndex = nextIndex(players, state.activePlayerIndex);
  const next = players[activePlayerIndex];
  const { letter } = ensurePlayableLetter(state.currentLetter, state.category, state.usedWords);
  return {
    ...state,
    players,
    activePlayerIndex,
    currentLetter: letter,
    attemptsLeft: next.attemptsLeft,
    turnStartedAtMs: nowMs,
    lastFeedback: { kind: "skip", text: `${outText} Ходит ${next.name} на букву «${letter}».` },
  };
}

/** Время того, кто ходит, кончилось. */
export function expireChainTime(state: ChainGameState, nowMs: number = Date.now()): ChainGameState {
  if (state.phase !== "playing") return state;
  return eliminate(state, { ...state.players[state.activePlayerIndex], timeLeftMs: 0 }, "time", nowMs);
}

/** Убирает тех, кто ушёл из комнаты: их ход иначе ждали бы до конца их времени. */
export function dropChainPlayers(
  state: ChainGameState,
  gone: ReadonlySet<string>,
  nowMs: number = Date.now()
): ChainGameState {
  let next = state;
  for (const { id } of state.players) {
    const player = next.players.find((p) => p.id === id);
    if (next.phase === "playing" && player && player.out === null && gone.has(id)) {
      next = eliminate(next, player, "left", nowMs);
    }
  }
  return next;
}

/** Вернулся после обрыва связи: снова ходит, со своими словами и временем. */
export function returnChainPlayers(state: ChainGameState, back: ReadonlySet<string>): ChainGameState {
  const returning = state.players.filter((p) => p.out === "left" && back.has(p.id));
  if (state.phase !== "playing" || returning.length === 0) return state;
  const stillOut = state.players
    .filter((p) => p.out !== null && !returning.includes(p))
    .sort((a, b) => (a.outOrder ?? 0) - (b.outOrder ?? 0));
  return {
    ...state,
    players: state.players.map((p) =>
      returning.includes(p)
        ? { ...p, out: null, outOrder: null }
        : { ...p, outOrder: p.out === null ? null : stillOut.indexOf(p) + 1 }
    ),
    lastFeedback: { kind: "info", text: `${returning.map((p) => p.name).join(", ")} снова в игре.` },
  };
}

/** Сколько времени осталось у того, кто ходит. */
function timeLeft(state: ChainGameState, nowMs: number): number {
  const elapsedMs = state.turnStartedAtMs > 0 ? Math.max(0, nowMs - state.turnStartedAtMs) : 0;
  return state.players[state.activePlayerIndex].timeLeftMs - elapsedMs;
}

function consumeAttemptOnError(
  state: ChainGameState,
  reasonText: string,
  nowMs: number
): ChainGameState {
  const active = state.players[state.activePlayerIndex];
  const player: ChainPlayer = {
    ...active,
    attemptsLeft: Math.max(0, active.attemptsLeft - 1),
    timeLeftMs: Math.max(0, timeLeft(state, nowMs) - ERROR_TIME_PENALTY_MS),
  };
  if (player.attemptsLeft === 0) return eliminate(state, player, "attempts", nowMs);
  if (player.timeLeftMs === 0) return eliminate(state, player, "time", nowMs);

  return {
    ...state,
    players: state.players.map((p) => (p.id === player.id ? player : p)),
    attemptsLeft: player.attemptsLeft,
    turnStartedAtMs: nowMs,
    lastFeedback: {
      kind: "error",
      text: `${reasonText} Минус ${Math.round(ERROR_TIME_PENALTY_MS / 1000)} секунды, осталось попыток: ${player.attemptsLeft} из ${MAX_ATTEMPTS}.`,
    },
  };
}

/**
 * Проверяет введённое слово:
 * - при верном слове останавливает таймер текущего игрока, прибавляет ему +1 слово и запускает таймер следующего;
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
    // Забыли переключить язык: слово не засчитываем, но и не наказываем
    return {
      ...state,
      lastFeedback: {
        kind: "error",
        text: `${/[a-z]/i.test(trimmed) ? "Переключи клавиатуру на русский язык" : "Пиши только русскими буквами"}. Попытка не потрачена.`,
      },
    };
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

  // Слово верное! Останавливаем таймер игрока и запускаем часы следующего
  const activePlayer = state.players[state.activePlayerIndex];
  const players = state.players.map((p) =>
    p.id === activePlayer.id
      ? { ...p, timeLeftMs: Math.max(100, timeLeft(state, nowMs)), wordsCount: p.wordsCount + 1 }
      : p
  );
  const activePlayerIndex = nextIndex(players, state.activePlayerIndex);
  const next = players[activePlayerIndex];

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

  let feedbackText = `Отлично, «${clean}»! Таймер остановлен — теперь ходит ${next.name} на букву «${nextLetter}».`;
  if (skippedEnding && !replaced) {
    feedbackText = `Отлично, «${clean}»! «${skippedEnding.toUpperCase()}» пропускаем, ${next.name} ходит на «${nextLetter}».`;
  } else if (replaced) {
    feedbackText = `Отлично, «${clean}»! Все слова на «${rawNextLetter}» уже названы — продолжаем на «${nextLetter}».`;
  }

  return {
    ...state,
    players,
    activePlayerIndex,
    currentLetter: nextLetter,
    // Попытки следующего игрока — его личные оставшиеся попытки на игру!
    attemptsLeft: next.attemptsLeft,
    turnStartedAtMs: nowMs,
    history: [...state.history, entry],
    usedWords: nextUsedWords,
    lastFeedback: {
      kind: "ok",
      text: feedbackText,
    },
  };
}

/** Пропуск слова: списывает 1 из 3 сердечек, останавливает таймер игрока и передаёт ход следующему. */
export function skipChainTurn(
  state: ChainGameState,
  nowMs: number = Date.now()
): ChainGameState {
  if (state.phase !== "playing") return state;

  const active = state.players[state.activePlayerIndex];
  const player: ChainPlayer = {
    ...active,
    hearts: Math.max(0, active.hearts - 1),
    timeLeftMs: Math.max(100, timeLeft(state, nowMs)),
  };
  if (player.hearts === 0) return eliminate(state, player, "hearts", nowMs);

  const players = state.players.map((p) => (p.id === player.id ? player : p));
  const activePlayerIndex = nextIndex(players, state.activePlayerIndex);
  const next = players[activePlayerIndex];
  const { letter } = ensurePlayableLetter(state.currentLetter, state.category, state.usedWords);

  return {
    ...state,
    players,
    activePlayerIndex,
    currentLetter: letter,
    attemptsLeft: next.attemptsLeft,
    turnStartedAtMs: nowMs,
    lastFeedback: {
      kind: "skip",
      text: `${player.name}: пропуск хода (−1 сердечко, осталось ${player.hearts}). Ходит ${next.name} на букву «${letter}».`,
    },
  };
}
