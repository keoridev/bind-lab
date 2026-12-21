/** Кусок текста для показа: слово целиком (не рвётся при переносе), пробел или перенос строки. */
export type TextSegment =
  | { kind: "word"; start: number; text: string }
  | { kind: "space"; index: number }
  | { kind: "newline"; index: number };

/**
 * Делит текст на слова, пробелы и переносы, сохраняя индекс каждого символа.
 * Слово рисуется одним блоком без переноса внутри — как на Monkeytype.
 */
export function segmentText(text: string): TextSegment[] {
  const out: TextSegment[] = [];
  let wordStart = -1;
  const flush = (end: number) => {
    if (wordStart !== -1) {
      out.push({ kind: "word", start: wordStart, text: text.slice(wordStart, end) });
      wordStart = -1;
    }
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === " ") {
      flush(i);
      out.push({ kind: "space", index: i });
    } else if (ch === "\n") {
      flush(i);
      out.push({ kind: "newline", index: i });
    } else if (wordStart === -1) {
      wordStart = i;
    }
  }
  flush(text.length);
  return out;
}
