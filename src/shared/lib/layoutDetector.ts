import { CODE_TO_CANONICAL_KEY } from "@/shared/config";

export type KeyboardLayout = "RU" | "EN";

const CYRILLIC_REGEX = /[а-яА-ЯёЁ]/;
const LATIN_REGEX = /[a-zA-Z]/;

/**
 * Определяет текущую раскладку клавиатуры по нажатому символу или строке.
 */
export function detectLayoutFromChar(
  char: string,
  fallback: KeyboardLayout = "RU"
): KeyboardLayout {
  if (CYRILLIC_REGEX.test(char)) return "RU";
  if (LATIN_REGEX.test(char)) return "EN";
  return fallback;
}

/**
 * Преобразует KeyboardEvent в канонический токен клавиши (например, "C", "V", "Left"),
 * игнорируя текущую раскладку за счет использования event.code.
 */
export function getCanonicalKey(event: KeyboardEvent): string | null {
  if (CODE_TO_CANONICAL_KEY[event.code]) {
    return CODE_TO_CANONICAL_KEY[event.code];
  }
  if (event.key.length === 1 && LATIN_REGEX.test(event.key)) {
    return event.key.toUpperCase();
  }
  return null;
}
