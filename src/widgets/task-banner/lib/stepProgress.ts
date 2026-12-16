export type StepState = "done" | "current" | "upcoming";
export type GroupProgress = "done" | "touched" | "none";

export interface StepGroup {
  /** Подписи клавиш комбинации: ["Ctrl", "C"] */
  labels: string[];
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е").replace(/\s+/g, "");
}

/**
 * Определяет, какой шаг задания сейчас выполняется. Шаг привязывается к комбинации,
 * если её клавиши (например, «Ctrl + C») упомянуты в тексте шага. Шаги без комбинации
 * считаются выполненными, когда игрок уже взялся за один из следующих шагов.
 * Возвращает null, если ни один шаг не упоминает комбинацию: тогда подсветка не нужна.
 */
export function computeStepStates(
  steps: string[],
  groups: StepGroup[],
  progress: GroupProgress[],
  solved: boolean
): StepState[] | null {
  const combos = groups.map((g) => normalize(g.labels.join("+")));
  const matched = steps.map((step) => {
    const text = normalize(step);
    return combos.flatMap((combo, i) => (combo && text.includes(combo) ? [i] : []));
  });
  if (matched.every((m) => m.length === 0)) return null;
  if (solved) return steps.map(() => "done");

  const done = steps.map((step, i) => {
    const own = matched[i];
    if (own.length > 0) {
      const results = own.map((g) => progress[g] === "done");
      return normalize(step).includes("или") ? results.some(Boolean) : results.every(Boolean);
    }
    return matched.slice(i + 1).some((later) =>
      later.some((g) => progress[g] === "done" || progress[g] === "touched")
    );
  });

  const current = done.indexOf(false);
  return steps.map((_, i) =>
    done[i] && (current === -1 || i < current)
      ? "done"
      : i === current
        ? "current"
        : "upcoming"
  );
}
