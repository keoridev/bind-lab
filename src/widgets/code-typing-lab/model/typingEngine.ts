export interface TypingState {
  /** Сколько символов эталона уже набрано верно. */
  pos: number;
  /** Всего нажатий-ошибок. */
  errors: number;
  /** Последняя нажатая клавиша была ошибочной. */
  wrong: boolean;
  startedAt: number | null;
  finishedAt: number | null;
  /** Сколько верных нажатий пользователь сделал сам (без автопропуска). */
  typed: number;
}

export const INITIAL_TYPING_STATE: TypingState = {
  pos: 0,
  errors: 0,
  wrong: false,
  startedAt: null,
  finishedAt: null,
  typed: 0,
};

function skipIndent(text: string, pos: number): number {
  let p = pos;
  while (p < text.length && (text[p] === " " || text[p] === "\t")) p++;
  return p;
}

/** Нажатие печатной клавиши или Enter ("\n"). */
export function typeKey(
  text: string,
  state: TypingState,
  key: string,
  now: number
): TypingState {
  if (state.finishedAt !== null || state.pos >= text.length) return state;
  const startedAt = state.startedAt ?? now;
  const expected = text[state.pos];

  if (key !== expected) {
    return { ...state, startedAt, errors: state.errors + 1, wrong: true };
  }

  let pos = state.pos + 1;
  // После перевода строки отступ ставится сам, как в редакторе кода.
  if (expected === "\n") pos = skipIndent(text, pos);

  const done = pos >= text.length;
  return {
    ...state,
    pos,
    startedAt,
    wrong: false,
    typed: state.typed + 1,
    finishedAt: done ? now : null,
  };
}

/** Backspace: откат на один символ; автоотступ откатывается вместе с переводом строки. */
export function backspace(text: string, state: TypingState): TypingState {
  if (state.finishedAt !== null) return state;
  if (state.wrong) return { ...state, wrong: false };
  if (state.pos === 0) return state;
  let pos = state.pos - 1;
  // Ведущий отступ строки ставится автоматически — откатываем его вместе с Enter.
  let q = pos;
  while (q >= 0 && (text[q] === " " || text[q] === "\t")) q--;
  if (q >= 0 && q < pos && text[q] === "\n") pos = q;
  return { ...state, pos, wrong: false };
}

export interface TypingResult {
  cpm: number;
  accuracy: number;
  timeMs: number;
}

export function computeResult(
  state: TypingState,
  now: number
): TypingResult | null {
  if (state.startedAt === null) return null;
  const end = state.finishedAt ?? now;
  const timeMs = Math.max(end - state.startedAt, 1);
  const total = state.typed + state.errors;
  return {
    cpm: Math.round((state.typed / timeMs) * 60_000),
    accuracy: total === 0 ? 100 : Math.round((state.typed / total) * 100),
    timeMs,
  };
}
