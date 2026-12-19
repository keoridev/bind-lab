/**
 * Мини-курс по Flexbox на живых карточках (не игра): ученик переключает свойство
 * и сразу видит, что делает родитель с детьми. Здесь — данные и чистые функции.
 */
export type Display = "block" | "flex";
export type Direction = "row" | "column";
export type Justify = "flex-start" | "center" | "flex-end" | "space-between" | "space-around";
export type Align = "stretch" | "flex-start" | "center" | "flex-end";
export type Wrap = "nowrap" | "wrap";

export interface FlexState {
  display: Display;
  direction: Direction;
  justify: Justify;
  align: Align;
  gap: 0 | 12 | 24;
  wrap: Wrap;
  /** Узкий контейнер — нужен, чтобы увидеть перенос строк */
  narrow: boolean;
}

export const DEFAULT_FLEX: FlexState = {
  display: "block",
  direction: "row",
  justify: "flex-start",
  align: "stretch",
  gap: 0,
  wrap: "nowrap",
  narrow: false,
};

export type FlexProp = "display" | "direction" | "justify" | "align" | "gap" | "wrap";

export interface FlexOption {
  value: string;
  label: string;
  /** Что происходит при этом значении — одним предложением */
  explain: string;
}

export interface FlexStep {
  id: string;
  /** Короткое название на вкладке */
  tab: string;
  title: string;
  /** Что это и зачем */
  intro: string;
  /** Свойство, которое переключает ученик (нет у вводного шага и у «Своё») */
  prop?: FlexProp;
  cssName?: string;
  options?: FlexOption[];
}

export const FLEX_STEPS: FlexStep[] = [
  {
    id: "family",
    tab: "Родитель и дети",
    title: "Кто тут родитель, а кто дети",
    intro:
      "Рамка `.team` — родитель. Карточки внутри неё — дети. А аватарка внутри карточки — уже внук. Пока у родителя нет никаких правил раскладки, дети просто идут друг под другом, каждая на всю строку. Дальше мы будем давать РОДИТЕЛЮ правила — и смотреть, как он расставляет детей.",
  },
  {
    id: "display",
    tab: "display: flex",
    title: "display: flex — включаем раскладку",
    intro:
      "Пишем на родителе. Он становится flex-контейнером и ставит своих прямых детей в ряд. Нажми и сравни: block — карточки друг под другом, flex — в ряд.",
    prop: "display",
    cssName: "display",
    options: [
      { value: "block", label: "block", explain: "Обычный блок: каждая карточка занимает свою строку." },
      { value: "flex", label: "flex", explain: "Родитель включил flex: карточки встали в ряд. Аватарки (внуки) никуда не двигаются — flex раскладывает только прямых детей." },
    ],
  },
  {
    id: "direction",
    tab: "flex-direction",
    title: "flex-direction — куда идёт ряд",
    intro:
      "Задаёт главную ось: по ней выстраиваются дети. Row — вдоль строки (слева направо), column — вдоль столбика (сверху вниз). Поперечная ось всегда перпендикулярна главной.",
    prop: "direction",
    cssName: "flex-direction",
    options: [
      { value: "row", label: "row", explain: "Главная ось горизонтальная: карточки идут слева направо." },
      { value: "column", label: "column", explain: "Главная ось вертикальная: карточки идут сверху вниз. Поперечная теперь горизонтальная." },
    ],
  },
  {
    id: "justify",
    tab: "justify-content",
    title: "justify-content — расставляем по главной оси",
    intro:
      "Решает, где вдоль главной оси окажутся дети и как распределится свободное место. В ряду — это выравнивание по горизонтали.",
    prop: "justify",
    cssName: "justify-content",
    options: [
      { value: "flex-start", label: "flex-start", explain: "Все карточки прижаты к началу оси (слева в ряду)." },
      { value: "center", label: "center", explain: "Карточки сгруппированы по центру главной оси." },
      { value: "flex-end", label: "flex-end", explain: "Карточки прижаты к концу оси (справа в ряду)." },
      { value: "space-between", label: "space-between", explain: "Первая и последняя у краёв, свободное место поровну между ними." },
      { value: "space-around", label: "space-around", explain: "Вокруг каждой карточки одинаковый запас места." },
    ],
  },
  {
    id: "align",
    tab: "align-items",
    title: "align-items — расставляем по поперечной оси",
    intro:
      "То же, но поперёк: в ряду — по вертикали. Посмотри на третью карточку — она выше остальных, и на stretch видно, как все растягиваются до одной высоты.",
    prop: "align",
    cssName: "align-items",
    options: [
      { value: "stretch", label: "stretch", explain: "Карточки растянуты на всю высоту контейнера (так по умолчанию)." },
      { value: "flex-start", label: "flex-start", explain: "Карточки прижаты к началу поперечной оси (в ряду — наверх)." },
      { value: "center", label: "center", explain: "Карточки по центру поперечной оси. Так центрируют по вертикали." },
      { value: "flex-end", label: "flex-end", explain: "Карточки прижаты к концу поперечной оси (в ряду — вниз)." },
    ],
  },
  {
    id: "gap",
    tab: "gap",
    title: "gap — отступ между детьми",
    intro:
      "Промежуток между соседями. Пишется на родителе и действует только на его прямых детей — не на внуков и не на того, кто «вывалился» наружу.",
    prop: "gap",
    cssName: "gap",
    options: [
      { value: "0", label: "0", explain: "Карточки вплотную." },
      { value: "12", label: "12px", explain: "Небольшой аккуратный промежуток." },
      { value: "24", label: "24px", explain: "Большой воздух между карточками." },
    ],
  },
  {
    id: "wrap",
    tab: "flex-wrap",
    title: "flex-wrap — что делать, когда не помещаются",
    intro:
      "Здесь пять карточек и узкий родитель. Без переноса они вылезают за рамку (или сжимаются). С wrap лишние переходят на следующую строку.",
    prop: "wrap",
    cssName: "flex-wrap",
    options: [
      { value: "nowrap", label: "nowrap", explain: "Все в одну линию — карточки вылезают за рамку родителя." },
      { value: "wrap", label: "wrap", explain: "Не поместились — перешли на следующую строку." },
    ],
  },
  {
    id: "free",
    tab: "Попробуй сам",
    title: "Попробуй сам: все свойства сразу",
    intro:
      "Теперь крутись как хочешь. Смотри на код справа — именно его ты и пишешь в редакторе. Подсказка: чтобы центрировать по обеим осям, нужны justify-content: center и align-items: center на родителе.",
  },
];

export function propValue(state: FlexState, prop: FlexProp): string {
  return String(state[prop]);
}

/** CSS, который соответствует текущему состоянию (только то, что отличается от умолчаний). */
export function buildFlexCss(state: FlexState): string {
  if (state.display === "block") {
    return ".team {\n  /* пока обычный блок: дети идут друг под другом */\n}";
  }
  const lines = ["  display: flex;"];
  if (state.direction !== "row") lines.push(`  flex-direction: ${state.direction};`);
  if (state.justify !== "flex-start") lines.push(`  justify-content: ${state.justify};`);
  if (state.align !== "stretch") lines.push(`  align-items: ${state.align};`);
  if (state.gap > 0) lines.push(`  gap: ${state.gap}px;`);
  if (state.wrap !== "nowrap") lines.push(`  flex-wrap: ${state.wrap};`);
  return `.team {\n${lines.join("\n")}\n}`;
}

/** Описание осей для подписи под сценой. */
export function describeAxes(state: FlexState): { main: string; cross: string } | null {
  if (state.display !== "flex") return null;
  return state.direction === "row"
    ? { main: "→ слева направо", cross: "↓ сверху вниз" }
    : { main: "↓ сверху вниз", cross: "→ слева направо" };
}

/** Сколько карточек показывать: на «переносе» их больше, чем помещается. */
export function cardCount(stepId: string): number {
  return stepId === "wrap" || stepId === "free" ? 5 : 3;
}

/** Применяет выбор ученика к состоянию. */
export function applyOption(state: FlexState, prop: FlexProp, value: string): FlexState {
  switch (prop) {
    case "gap":
      return { ...state, gap: Number(value) as FlexState["gap"] };
    case "display":
    case "direction":
    case "justify":
    case "align":
    case "wrap":
      return { ...state, [prop]: value } as FlexState;
  }
}

/** При переходе к урокам про оси flex уже должен быть включён — иначе нечего показывать. */
export function stateForStep(state: FlexState, stepIndex: number): FlexState {
  const id = FLEX_STEPS[stepIndex]?.id;
  const needsFlex = id !== "family" && id !== "display";
  const next = needsFlex && state.display === "block" ? { ...state, display: "flex" as const } : state;
  return { ...next, narrow: id === "wrap" ? true : id === "free" ? next.narrow : false };
}
