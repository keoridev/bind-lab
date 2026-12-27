const same = (a: string, b: string) => a.toLowerCase().replace(/ё/g, "е") === b.toLowerCase().replace(/ё/g, "е");

export const sameWord = (a: string, b: string): boolean => same(a.trim(), b.trim());

/** Сколько букв с начала напечатано верно. Неверные буквы в поле не попадают. */
export function typedPrefix(word: string, text: string): string {
  let n = 0;
  while (n < word.length && n < text.length && same(word[n], text[n])) n += 1;
  return text.slice(0, n);
}

/** Печатает русское слово на английской раскладке. Знаки стоят там, где у нас х, ъ, ж, э и ё. */
export const wrongLayout = (text: string): boolean => /[a-z[\]{};'`]/i.test(text);
