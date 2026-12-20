export type ResultMoodKind = "empty" | "record" | "accuracy" | "slow" | "steady" | "good";

export function resultMoodKind(input: {
  isNewRecord: boolean;
  accuracy: number;
  consistency: number;
  chars: number;
}): ResultMoodKind {
  if (input.chars === 0) return "empty";
  if (input.isNewRecord) return "record";
  if (input.accuracy >= 98) return "accuracy";
  if (input.accuracy < 85) return "slow";
  if (input.consistency >= 75) return "steady";
  return "good";
}

/** Короткая добрая фраза по итогам заезда — без «взрослой» аналитики. */
export function resultMood(input: {
  isNewRecord: boolean;
  accuracy: number;
  consistency: number;
  chars: number;
}): string {
  switch (resultMoodKind(input)) {
    case "empty":
      return "Начни печатать — и тут появится результат.";
    case "record":
      return "Новый рекорд!";
    case "accuracy":
      return "Почти без ошибок — супер!";
    case "slow":
      return "Попробуй чуть медленнее — ошибок станет меньше.";
    case "steady":
      return "Ровный темп — так держать!";
    default:
      return "Хороший заезд! Ещё разок?";
  }
}
