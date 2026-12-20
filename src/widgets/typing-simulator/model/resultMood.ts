/** Короткая добрая фраза по итогам заезда — без «взрослой» аналитики. */
export function resultMood(input: {
  isNewRecord: boolean;
  accuracy: number;
  consistency: number;
  chars: number;
}): string {
  if (input.chars === 0) return "Начни печатать — и тут появится результат.";
  if (input.isNewRecord) return "Новый рекорд! 🎉";
  if (input.accuracy >= 98) return "Почти без ошибок — супер! ✨";
  if (input.accuracy < 85) return "Попробуй чуть медленнее — ошибок станет меньше.";
  if (input.consistency >= 75) return "Ровный темп — так держать! 👍";
  return "Хороший заезд! Ещё разок?";
}
