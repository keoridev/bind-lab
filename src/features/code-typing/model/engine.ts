/**
 * Движок набора кода: чистые функции над состоянием, без React и без обращения к часам.
 * Эталон — ASCII-текст; отступ в начале строки ставится сам после Enter.
 */

/** Пауза между нажатиями дольше этого в активное время не идёт. */
export const IDLE_CAP_MS = 3000;
/** Скорость показываем только после этого числа верных символов… */
export const MIN_CHARS_FOR_SPEED = 20;
/** …и после стольких миллисекунд активного ввода. */
export const MIN_MS_FOR_SPEED = 3000;

export interface TypingState {
  /** Сколько символов эталона уже набрано (включая автоотступ). */
  pos: number;
  /** Верные нажатия, которые пользователь сделал сам. */
  typed: number;
  errors: number;
  /** Последняя клавиша была ошибочной: что именно нажали. */
  wrong: string | null;
  /** Активное время ввода: паузы длиннее IDLE_CAP_MS не считаются. */
  activeMs: number;
  lastAt: number | null;
  finished: boolean;
}

export const INITIAL_TYPING_STATE: TypingState = {
  pos: 0,
  typed: 0,
  errors: 0,
  wrong: null,
  activeMs: 0,
  lastAt: null,
  finished: false,
};

const isIndent = (ch: string | undefined) => ch === " " || ch === "\t";

function skipIndent(text: string, pos: number): number {
  let p = pos;
  while (p < text.length && isIndent(text[p])) p++;
  return p;
}

function tick(
  state: TypingState,
  now: number,
): Pick<TypingState, "activeMs" | "lastAt"> {
  const delta =
    state.lastAt === null ? 0 : Math.min(now - state.lastAt, IDLE_CAP_MS);
  return { activeMs: state.activeMs + Math.max(delta, 0), lastAt: now };
}

/** Эталон с первой строки может начинаться с отступа — пропускаем сразу. */
export function initialState(text: string): TypingState {
  const pos = skipIndent(text, 0);
  return { ...INITIAL_TYPING_STATE, pos };
}

/** Печатная клавиша или Enter (`"\n"`). */
export function typeKey(
  text: string,
  state: TypingState,
  key: string,
  now: number,
): TypingState {
  if (state.finished || state.pos >= text.length) return state;
  const clock = tick(state, now);
  const expected = text[state.pos];

  if (key !== expected) {
    return { ...state, ...clock, errors: state.errors + 1, wrong: key };
  }
  let pos = state.pos + 1;
  if (expected === "\n") pos = skipIndent(text, pos);
  return {
    ...state,
    ...clock,
    pos,
    typed: state.typed + 1,
    wrong: null,
    finished: pos >= text.length,
  };
}

/** Backspace: сперва снимает ошибку, затем откатывает символ (автоотступ — вместе с Enter). */
export function backspace(text: string, state: TypingState): TypingState {
  if (state.finished) return state;
  if (state.wrong !== null) return { ...state, wrong: null };
  if (state.pos === 0) return state;
  let pos = state.pos - 1;
  let q = pos;
  while (q >= 0 && isIndent(text[q])) q--;
  if (q >= 0 && q < pos && text[q] === "\n") pos = q;
  // не заходим в отступ самой первой строки
  if (pos < skipIndent(text, 0) && text.slice(0, pos).trim() === "")
    pos = skipIndent(text, 0);
  return { ...state, pos, wrong: null };
}

export interface TypingMetrics {
  accuracy: number;
  /** null — данных ещё мало для честной скорости. */
  cpm: number | null;
  activeMs: number;
}

export function computeMetrics(
  state: TypingState,
  now?: number,
): TypingMetrics {
  const total = state.typed + state.errors;
  const activeMs =
    now !== undefined && state.lastAt !== null && !state.finished
      ? state.activeMs + Math.min(Math.max(now - state.lastAt, 0), IDLE_CAP_MS)
      : state.activeMs;
  const enough =
    state.typed >= MIN_CHARS_FOR_SPEED && activeMs >= MIN_MS_FOR_SPEED;
  return {
    accuracy: total === 0 ? 100 : Math.round((state.typed / total) * 100),
    cpm: enough ? Math.round((state.typed / activeMs) * 60_000) : null,
    activeMs,
  };
}

/** Строка эталона (с 1), в которой стоит курсор, и всего строк. */
export function lineProgress(
  text: string,
  pos: number,
): { line: number; total: number } {
  const total = text.split("\n").length;
  const line = text.slice(0, Math.min(pos, text.length - 1)).split("\n").length;
  return { line: Math.min(line, total), total };
}

export function describeKey(ch: string): string {
  if (ch === "\n") return "Enter";
  if (ch === " ") return "пробел";
  return ch;
}

/** Короткая подсказка по частой причине ошибки; `null`, если очевидной причины нет. */
export function layoutHint(pressed: string, expected: string): string | null {
  if (/[а-яё]/i.test(pressed)) {
    return "Похоже, включена русская раскладка — переключись на English.";
  }
  if (
    pressed.length === 1 &&
    expected.length === 1 &&
    pressed !== expected &&
    pressed.toLowerCase() === expected.toLowerCase()
  ) {
    return expected === expected.toUpperCase()
      ? "Нужна заглавная буква (Shift)."
      : "Нужна строчная буква — проверь Caps Lock.";
  }
  if (pressed === "\n" || pressed === " ") return null;
  return null;
}
