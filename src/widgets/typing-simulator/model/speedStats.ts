/** Итог проверки скорости: всё, что показываем ученику. */
export interface SpeedStats {
  /** Верно напечатанных символов */
  chars: number;
  /** Верно напечатанных слов целиком */
  words: number;
  /** Сколько секунд прошло (с десятыми) */
  seconds: number;
  charsPerMin: number;
  wordsPerMin: number;
  /** Точность по нажатиям, % */
  accuracy: number;
}

/** Сколько символов напечатано верно (по позициям). */
export function countCorrectChars(typed: string, target: string): number {
  let correct = 0;
  const len = Math.min(typed.length, target.length);
  for (let i = 0; i < len; i++) if (typed[i] === target[i]) correct++;
  return correct;
}

/** Сколько слов текста напечатано целиком и без ошибок. Недопечатанное слово не считается. */
export function countCorrectWords(typed: string, target: string): number {
  let count = 0;
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(target))) {
    const end = m.index + m[0].length;
    if (typed.length < end) break;
    if (typed.slice(m.index, end) === m[0]) count++;
  }
  return count;
}

export function computeSpeedStats(input: {
  typed: string;
  target: string;
  totalKeystrokes: number;
  correctKeystrokes: number;
  elapsedMs: number;
}): SpeedStats {
  const { typed, target, totalKeystrokes, correctKeystrokes, elapsedMs } = input;
  const sec = Math.max(0.5, elapsedMs / 1000);
  const chars = countCorrectChars(typed, target);
  const words = countCorrectWords(typed, target);
  return {
    chars,
    words,
    seconds: Math.round(sec * 10) / 10,
    charsPerMin: Math.round((chars / sec) * 60),
    wordsPerMin: Math.round((words / sec) * 60),
    accuracy: totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100,
  };
}
