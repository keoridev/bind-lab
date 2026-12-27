/** «1 слово», «2 слова», «5 слов». */
export function plural(n: number, one: string, few: string, many: string): string {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} ${one}`;
  return `${n} ${d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
}

export const wordsLabel = (n: number): string => plural(n, "слово", "слова", "слов");
