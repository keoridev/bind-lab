/**
 * «Box Model: задачки» — уровни-примеры, как в математике: дан CSS карточки,
 * нужно посчитать итоговый размер. Ответ и разбор считаются из чисел, а не пишутся руками,
 * поэтому они не могут разойтись с условием.
 */

export interface BoxSides {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface BoxSpec {
  /** Значение width (или height для задач по высоте). */
  size: number;
  padding: BoxSides;
  border: number;
  margin: number;
  sizing: "content-box" | "border-box";
}

export type BoxAsk =
  /** Ширина карточки от рамки до рамки. */
  | "total"
  /** Сколько места по горизонтали занимает карточка вместе с margin. */
  | "space"
  /** Ширина самого текста (content) внутри. */
  | "content"
  /** Какую width написать, чтобы карточка стала targetTotal. */
  | "needWidth"
  /** Высота карточки от рамки до рамки (size — это height). */
  | "totalHeight"
  /** Сколько места займут count карточек в ряд вместе с margin. */
  | "row";

export interface BoxTask {
  id: string;
  title: string;
  /** Вопрос простыми словами. */
  question: string;
  box: BoxSpec;
  ask: BoxAsk;
  /** Для needWidth: какую ширину нужно получить. */
  targetTotal?: number;
  /** Для row: сколько карточек в ряд. */
  count?: number;
  /** Подсказка после ошибки. */
  hint: string;
}

const all = (n: number): BoxSides => ({ top: n, right: n, bottom: n, left: n });
const vh = (v: number, h: number): BoxSides => ({
  top: v,
  right: h,
  bottom: v,
  left: h,
});

export const BOX_TASKS: BoxTask[] = [
  {
    id: "bm1",
    title: "Добавляем padding",
    question: "Какой будет ширина карточки?",
    box: {
      size: 100,
      padding: all(10),
      border: 0,
      margin: 0,
      sizing: "content-box",
    },
    ask: "total",
    hint: "padding есть и слева, и справа: прибавь его два раза.",
  },
  {
    id: "bm2",
    title: "Добавляем рамку",
    question: "Какой будет ширина карточки вместе с рамкой?",
    box: {
      size: 150,
      padding: all(10),
      border: 5,
      margin: 0,
      sizing: "content-box",
    },
    ask: "total",
    hint: "Рамка тоже с двух сторон: width + padding × 2 + border × 2.",
  },
  {
    id: "bm3",
    title: "Где margin?",
    question: "Сколько места по ширине займёт карточка вместе с margin?",
    box: {
      size: 100,
      padding: all(10),
      border: 2,
      margin: 20,
      sizing: "content-box",
    },
    ask: "space",
    hint: "margin — пустое место снаружи, слева и справа. Прибавь его к ширине карточки два раза.",
  },
  {
    id: "bm4",
    title: "Разный padding",
    question:
      "padding: 10px 30px — сверху/снизу 10, слева/справа 30. Какая ширина?",
    box: {
      size: 100,
      padding: vh(10, 30),
      border: 1,
      margin: 0,
      sizing: "content-box",
    },
    ask: "total",
    hint: "Для ширины важны только левый и правый padding — это второе число, 30.",
  },
  {
    id: "bm5",
    title: "Считаем высоту",
    question: "Тут задана height. Какой будет высота карточки?",
    box: {
      size: 50,
      padding: vh(10, 20),
      border: 3,
      margin: 0,
      sizing: "content-box",
    },
    ask: "totalHeight",
    hint: "Для высоты нужны верхний и нижний padding — это первое число, 10.",
  },
  {
    id: "bm6",
    title: "Фокус border-box",
    question: "Теперь box-sizing: border-box. Какая ширина карточки?",
    box: {
      size: 200,
      padding: all(20),
      border: 4,
      margin: 0,
      sizing: "border-box",
    },
    ask: "total",
    hint: "border-box значит: width — это уже вся карточка вместе с padding и рамкой.",
  },
  {
    id: "bm7",
    title: "Сколько места тексту",
    question: "border-box: сколько пикселей остаётся самому тексту внутри?",
    box: {
      size: 200,
      padding: all(20),
      border: 4,
      margin: 0,
      sizing: "border-box",
    },
    ask: "content",
    hint: "Отними от width padding и рамку — каждый по два раза.",
  },
  {
    id: "bm8",
    title: "Задача наоборот",
    question: "Карточка должна быть ровно 300px. Какую width написать?",
    box: {
      size: 0,
      padding: all(15),
      border: 5,
      margin: 0,
      sizing: "content-box",
    },
    ask: "needWidth",
    targetTotal: 300,
    hint: "Из 300 убери padding × 2 и border × 2 — что останется, то и width.",
  },
  {
    id: "bm9",
    title: "Две карточки в ряд",
    question:
      "Сколько места займут 2 карточки в ряд вместе с margin? Влезут в 500px?",
    box: {
      size: 200,
      padding: all(10),
      border: 2,
      margin: 10,
      sizing: "content-box",
    },
    ask: "row",
    count: 2,
    hint: "Посчитай место одной карточки (с margin с двух сторон) и умножь на 2.",
  },
];

/** Ширина от рамки до рамки. */
export function outerWidth(b: BoxSpec): number {
  if (b.sizing === "border-box") return b.size;
  return b.size + b.padding.left + b.padding.right + b.border * 2;
}

/** Высота от рамки до рамки (size — height). */
export function outerHeight(b: BoxSpec): number {
  if (b.sizing === "border-box") return b.size;
  return b.size + b.padding.top + b.padding.bottom + b.border * 2;
}

/** Ширина самого текста. */
export function contentWidth(b: BoxSpec): number {
  if (b.sizing === "content-box") return b.size;
  return b.size - b.padding.left - b.padding.right - b.border * 2;
}

export function taskAnswer(task: BoxTask): number {
  const b = task.box;
  switch (task.ask) {
    case "total":
      return outerWidth(b);
    case "space":
      return outerWidth(b) + b.margin * 2;
    case "content":
      return contentWidth(b);
    case "needWidth":
      return (
        (task.targetTotal ?? 0) -
        b.padding.left -
        b.padding.right -
        b.border * 2
      );
    case "totalHeight":
      return outerHeight(b);
    case "row":
      return (outerWidth(b) + b.margin * 2) * (task.count ?? 1);
  }
}

/** Разбор решения строкой, например «100 + 10 + 10 = 120». */
export function taskSolution(task: BoxTask): string {
  const b = task.box;
  const ans = taskAnswer(task);
  const p = b.padding;
  const bd = b.border ? ` + ${b.border} + ${b.border}` : "";
  switch (task.ask) {
    case "total":
      if (b.sizing === "border-box")
        return `border-box: ширина = width = ${ans}`;
      return `${b.size} + ${p.left} + ${p.right}${bd} = ${ans}`;
    case "space":
      return `${b.size} + ${p.left} + ${p.right}${bd} + ${b.margin} + ${b.margin} = ${ans}`;
    case "content":
      return `${b.size} − ${p.left} − ${p.right} − ${b.border} − ${b.border} = ${ans}`;
    case "needWidth":
      return `${task.targetTotal} − ${p.left} − ${p.right} − ${b.border} − ${b.border} = ${ans}`;
    case "totalHeight":
      return `${b.size} + ${p.top} + ${p.bottom}${bd} = ${ans}`;
    case "row": {
      const one = outerWidth(b) + b.margin * 2;
      const fit = ans <= 500 ? "влезают в 500px" : "не влезают в 500px";
      return `одна: ${outerWidth(b)} + ${b.margin} + ${b.margin} = ${one}; две: ${one} × ${task.count} = ${ans} — ${fit}`;
    }
  }
}

/** CSS карточки для показа в задаче. */
export function taskCss(task: BoxTask): string {
  const b = task.box;
  const p = b.padding;
  const pad = p.top === p.left ? `${p.top}px` : `${p.top}px ${p.left}px`;
  const lines = [".card {"];
  if (task.ask === "needWidth") lines.push("  width: ???;");
  else if (task.ask === "totalHeight") lines.push(`  height: ${b.size}px;`);
  else lines.push(`  width: ${b.size}px;`);
  if (b.sizing === "border-box") lines.push("  box-sizing: border-box;");
  lines.push(`  padding: ${pad};`);
  if (b.border) lines.push(`  border: ${b.border}px solid;`);
  if (b.margin) lines.push(`  margin: ${b.margin}px;`);
  lines.push("}");
  return lines.join("\n");
}

/** Ответ ребёнка: «120», «120px», « 120 » — всё засчитывается. */
export function parseAnswer(raw: string): number | null {
  const m = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .match(/^(-?\d+)(px)?$/);
  return m ? Number(m[1]) : null;
}

export function isCorrect(task: BoxTask, raw: string): boolean {
  return parseAnswer(raw) === taskAnswer(task);
}
