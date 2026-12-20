export const LAZY_DEV_PHRASE = "Разработчик сделает… если ему не лень.";

/** Что отвечает маскот на каждую попытку разбудить разработчика. */
export const WAKE_REPLIES = [
  "Разбудили. Он сказал «ещё пять минуточек».",
  "Он открыл ноутбук… и включил мемы.",
  "Написал TODO: «сделать потом». Это прогресс!",
  "Говорит, у него лапки.",
  "Ушёл за чаем. Вернётся. Наверное.",
  "Сказал, что код сам напишется, если в него верить.",
  "Перевернулся на другой бок.",
] as const;

export function wakeReply(count: number): string {
  if (count <= 0) return LAZY_DEV_PHRASE;
  if (count % 10 === 0) return `${count} раз будили! Разработчик почти проснулся 👀`;
  return WAKE_REPLIES[(count - 1) % WAKE_REPLIES.length];
}

