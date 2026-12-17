/**
 * Удобства редактора кода: Tab/Shift+Tab, автоотступ на Enter, парные скобки и кавычки,
 * автозакрытие HTML-тега. Чистые функции над состоянием поля, поэтому легко тестируются.
 */

export interface EditorState {
  value: string;
  start: number;
  end: number;
}

export type EditorLanguage = "html" | "css";

export interface EditorKey {
  key: string;
  shiftKey?: boolean;
}

const INDENT = "  ";
const PAIRS: Record<string, string> = {
  "{": "}",
  "(": ")",
  "[": "]",
  '"': '"',
  "'": "'",
};
const CLOSERS = new Set(Object.values(PAIRS));
const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta",
  "source", "track", "wbr",
]);

function lineStart(value: string, index: number): number {
  return value.lastIndexOf("\n", index - 1) + 1;
}

function indentOfLine(value: string, index: number): string {
  const from = lineStart(value, index);
  const match = /^[ \t]*/.exec(value.slice(from, index));
  return match ? match[0] : "";
}

function replace(
  s: EditorState,
  from: number,
  to: number,
  text: string,
  caret: number
): EditorState {
  return {
    value: s.value.slice(0, from) + text + s.value.slice(to),
    start: caret,
    end: caret,
  };
}

function indentLines(s: EditorState, outdent: boolean): EditorState {
  const from = lineStart(s.value, s.start);
  let to = s.end;
  if (to > s.start && s.value[to - 1] === "\n") to -= 1;
  const endOfBlock = s.value.indexOf("\n", to);
  const blockEnd = endOfBlock === -1 ? s.value.length : endOfBlock;
  const block = s.value.slice(from, blockEnd).split("\n");

  let firstDelta = 0;
  let totalDelta = 0;
  const changed = block.map((line, i) => {
    let next = line;
    if (outdent) {
      const m = /^( {1,2}|\t)/.exec(line);
      if (m) next = line.slice(m[0].length);
    } else {
      next = INDENT + line;
    }
    const delta = next.length - line.length;
    if (i === 0) firstDelta = delta;
    totalDelta += delta;
    return next;
  });

  return {
    value: s.value.slice(0, from) + changed.join("\n") + s.value.slice(blockEnd),
    start: Math.max(from, s.start + firstDelta),
    end: s.end + totalDelta,
  };
}

/** Строка заканчивается открывающим тегом (не void и не закрывающим): дальше идёт вложенность. */
function endsWithOpeningTag(linePrefix: string): boolean {
  const m = /<([a-zA-Z][\w-]*)(?:\s[^<>]*)?>\s*$/.exec(linePrefix);
  return m !== null && !VOID_TAGS.has(m[1].toLowerCase());
}

/** Тег, открытый прямо перед курсором: «<div class="a"» → div. */
function openTagBefore(value: string, caret: number): string | null {
  const before = value.slice(0, caret);
  const m = /<([a-zA-Z][\w-]*)(?:\s[^<>]*)?$/.exec(before);
  if (!m) return null;
  if (before.endsWith("/")) return null;
  const tag = m[1].toLowerCase();
  return VOID_TAGS.has(tag) ? null : m[1];
}

/**
 * Возвращает новое состояние или `null`, если браузер должен обработать клавишу сам.
 */
export function applyEditorKey(
  state: EditorState,
  event: EditorKey,
  language: EditorLanguage
): EditorState | null {
  const { value, start, end } = state;
  const hasSelection = start !== end;
  const before = value[start - 1] ?? "";
  const after = value[end] ?? "";

  if (event.key === "Tab") {
    const multiline = value.slice(start, end).includes("\n");
    if (event.shiftKey || multiline) return indentLines(state, Boolean(event.shiftKey));
    return replace(state, start, end, INDENT, start + INDENT.length);
  }

  if (event.key === "Enter") {
    const indent = indentOfLine(value, start);
    const opensBlock =
      (before === "{" && after === "}") ||
      (language === "html" && before === ">" && value.startsWith("</", end));
    if (opensBlock) {
      const inner = `\n${indent}${INDENT}`;
      const text = `${inner}\n${indent}`;
      return replace(state, start, end, text, start + inner.length);
    }
    const prefix = value.slice(lineStart(value, start), start);
    const extra =
      before === "{" || (language === "html" && endsWithOpeningTag(prefix))
        ? INDENT
        : "";
    const text = `\n${indent}${extra}`;
    return replace(state, start, end, text, start + text.length);
  }

  if (event.key === "Backspace" && !hasSelection) {
    if (PAIRS[before] === after && after !== "") {
      return replace(state, start - 1, end + 1, "", start - 1);
    }
    return null;
  }

  // Закрывающий символ, который уже стоит справа, просто «перешагиваем»
  if (!hasSelection && CLOSERS.has(event.key) && after === event.key) {
    return { value, start: start + 1, end: start + 1 };
  }

  if (event.key in PAIRS) {
    const isQuote = event.key === '"' || event.key === "'";
    if (hasSelection) {
      const selected = value.slice(start, end);
      const close = PAIRS[event.key];
      return {
        value: value.slice(0, start) + event.key + selected + close + value.slice(end),
        start: start + 1,
        end: end + 1,
      };
    }
    // Кавычку после буквы (апостроф, закрытие значения) парой не дублируем
    if (isQuote && /[\w]/.test(before)) return null;
    const nextOk = after === "" || /[\s)\]}>]/.test(after);
    if (!nextOk) return null;
    const pair = event.key + PAIRS[event.key];
    return replace(state, start, end, pair, start + 1);
  }

  if (event.key === ">" && language === "html" && !hasSelection) {
    const tag = openTagBefore(value, start);
    if (tag) {
      const text = `></${tag}>`;
      return replace(state, start, end, text, start + 1);
    }
  }

  return null;
}
