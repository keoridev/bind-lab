/**
 * Находит в описании уровня фрагменты для подсветки: комбинации клавиш
 * (Ctrl + C, Win + E), названия в «ёлочках» и отдельные клавиши (F5, ЛКМ).
 * Границы слов задаются через \p{L}, потому что \b не работает с кириллицей,
 * и чтобы «Win» внутри «Windows» не подсвечивался.
 */
const NOT_LETTER_BEFORE = "(?<![\\p{L}\\p{N}])";
const NOT_LETTER_AFTER = "(?![\\p{L}\\p{N}])";
const MODIFIER = `(?:Ctrl|Win|Alt|Shift)${NOT_LETTER_AFTER}`;
const KEY_IN_COMBO = `(?:${MODIFIER}|[A-Za-zА-Яа-яЁё0-9]+)`;
const SINGLE_KEY =
  "(?:Home|End|F5|F4|Tab|Enter|Backspace|Delete|Esc|ЛКМ|ПКМ|СКМ)";

const HIGHLIGHT_SOURCE =
  `(${NOT_LETTER_BEFORE}${MODIFIER}(?:\\s*\\+\\s*${KEY_IN_COMBO})*` +
  `|«[^»]+»` +
  `|${NOT_LETTER_BEFORE}${SINGLE_KEY}${NOT_LETTER_AFTER})`;

export interface HighlightPart {
  text: string;
  highlighted: boolean;
}

export function splitHighlights(text: string): HighlightPart[] {
  // split с одной захватывающей группой кладёт совпадения на нечётные позиции
  return text
    .split(new RegExp(HIGHLIGHT_SOURCE, "u"))
    .map((part, idx) => ({ text: part, highlighted: idx % 2 === 1 }))
    .filter((part) => part.text.length > 0);
}
