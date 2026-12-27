export interface GameProps<T> {
  /** Одинаковое у всего класса число: из него получаются слова и задания. */
  seed: number;
  playerId: string;
  /** Что уже сделано в этом раунде (после F5 или обрыва связи). */
  saved: { score: number; data: T } | null;
  onProgress: (score: number, data: T) => void;
}
