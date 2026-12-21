export interface ExamAdviceInput {
  passed: boolean;
  accuracy: number;
  cpm: number;
  errors: number;
  minAccuracy: number;
  minCpm: number;
}

export interface ExamAdviceContext {
  typingTrack?: "keys" | "touch" | "phrases";
  isSequence: boolean;
}

/** Советы после несданного экзамена: зависят от того, чего не хватило. */
export function getExamAdvice(
  outcome: ExamAdviceInput,
  ctx: ExamAdviceContext
): string[] {
  if (outcome.passed) return [];

  const lowAccuracy = outcome.accuracy < outcome.minAccuracy;
  const lowSpeed = outcome.minCpm > 0 && outcome.cpm < outcome.minCpm;
  const tips: string[] = [];

  if (lowAccuracy) {
    tips.push(
      ctx.isSequence
        ? "Не торопись: перед нажатием прочитай шаг и найди клавишу на клавиатуре."
        : "Сбавь темп: точность важнее скорости. Скорость придёт сама, когда ошибок станет меньше."
    );
    if (!ctx.isSequence) {
      tips.push(
        "Смотри на текст, а не на клавиатуру. Если сбился, найди насечки на «А» и «О» и верни пальцы на домашний ряд."
      );
      tips.push(
        "Ошибся — не стирай и не злись, просто печатай дальше: каждая ошибка считается один раз."
      );
    }
  }

  if (lowSpeed) {
    tips.push(
      "Печатай ровно, без рывков: стабильный ритм быстрее, чем «быстро-медленно-быстро».",
      "Не отрывай пальцы далеко от клавиш и возвращай их на домашний ряд после каждой буквы."
    );
  }

  if (lowAccuracy && !ctx.isSequence) {
    tips.push(
      "Проверь раскладку: RU и EN переключаются кнопкой вверху или Alt + Shift."
    );
  }

  if (ctx.typingTrack === "touch") {
    tips.push(
      "Не получается? Вернись на пару уроков этапа назад и повтори слабые буквы, потом пересдай."
    );
  } else if (ctx.typingTrack === "keys") {
    tips.push(
      "Если забыл, где клавиша, загляни во вкладку «Что за клавиша?» и вернись к экзамену."
    );
  }

  return tips.slice(0, 5);
}
