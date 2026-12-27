/** Из каждого слова собирается хотя бы девять простых. */
export const BASE_WORDS = [
  "снеговик", "снегопад", "праздник", "программист", "библиотека", "велосипед", "космонавт", "одноклассник",
  "воспитатель", "электростанция", "динозавр", "клавиатура", "парикмахер", "ресторан", "кинотеатр", "апельсин",
  "понедельник", "картофель", "учительница", "телевизор",
] as const;

export const MIN_WORD = 3;

export const baseWord = (seed: number): string => BASE_WORDS[seed % BASE_WORDS.length];

/** Какие плитки заняты набранными буквами. null — такой буквы (или стольких) в слове нет. */
export function usedTiles(base: string, text: string): number[] | null {
  const used: number[] = [];
  for (const ch of text) {
    const i = [...base].findIndex((b, n) => b === ch && !used.includes(n));
    if (i < 0) return null;
    used.push(i);
  }
  return used;
}

export const wordPoints = (word: string): number => word.length - MIN_WORD + 1;
export const wordsScore = (words: readonly string[]): number => words.reduce((sum, w) => sum + wordPoints(w), 0);

/** Почему слово не подходит; null — подходит. */
export function wordProblem(
  base: string,
  word: string,
  found: readonly string[],
  known: (word: string) => boolean,
): string | null {
  if (word.length < MIN_WORD) return "Нужно слово хотя бы из трёх букв";
  if (word === base) return "Это само слово. Собери другое";
  if (usedTiles(base, word) === null) return "Для этого слова не хватает букв";
  if (found.includes(word)) return "Это слово уже есть";
  if (!known(word)) return "Такого слова в словаре нет";
  return null;
}

/** Что ещё можно было собрать, длинные вперёд. */
export function missedWords(base: string, found: readonly string[], pool: readonly string[]): string[] {
  return [...new Set(pool)]
    .filter((w) => w.length >= MIN_WORD && w !== base && !found.includes(w) && usedTiles(base, w) !== null)
    .sort((a, b) => b.length - a.length || a.localeCompare(b));
}
