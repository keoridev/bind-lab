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

/**
 * Формирует список активных клавиш из KeyboardEvent в стабильном порядке модификаторов.
 */
export function extractPressedKeys(event: KeyboardEvent): string[] {
  const keys: string[] = [];

  if (event.ctrlKey || event.metaKey) keys.push("Ctrl");
  if (event.shiftKey) keys.push("Shift");
  if (event.altKey) keys.push("Alt");

  const mainKey = getCanonicalKey(event);
  if (
    mainKey &&
    mainKey !== "Control" &&
    mainKey !== "Shift" &&
    mainKey !== "Alt" &&
    mainKey !== "Meta"
  ) {
    keys.push(mainKey);
  }

  return keys;
}

