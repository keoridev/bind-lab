import { z } from "zod";

/**
 * Проверки решения. Они смотрят на DOM и вычисленные стили живой сцены,
 * а не на текст кода, поэтому подходят любые рабочие варианты правки.
 */
export const CheckSchema = z.discriminatedUnion("type", [
  /** `child` — прямой ребёнок `parent` (при `all` — каждый подходящий элемент). */
  z.object({
    type: z.literal("child"),
    parent: z.string().min(1),
    child: z.string().min(1),
    all: z.boolean().optional(),
  }),
  /** Прямые дети `parent` идут в порядке `selectors`. */
  z.object({
    type: z.literal("order"),
    parent: z.string().min(1),
    selectors: z.array(z.string().min(1)).min(2),
  }),
  /** Сколько прямых детей `selector` у `parent`. */
  z.object({
    type: z.literal("childrenCount"),
    parent: z.string().min(1),
    selector: z.string().min(1),
    count: z.number().int().min(0),
  }),
  /** Элементы стоят в одну строку (один селектор — все его совпадения). */
  z.object({
    type: z.literal("sameRow"),
    selectors: z.array(z.string().min(1)).min(1),
  }),
  /** Элементы стоят друг под другом, в порядке перечисления. */
  z.object({
    type: z.literal("stacked"),
    selectors: z.array(z.string().min(1)).min(2),
  }),
  /** Элементы идут слева направо, в порядке перечисления. */
  z.object({
    type: z.literal("leftToRight"),
    selectors: z.array(z.string().min(1)).min(2),
  }),
  /** Между соседями не меньше `px` пикселей (по горизонтали, а с axis "y" — по вертикали). */
  z.object({
    type: z.literal("gapAtLeast"),
    selector: z.string().min(1),
    px: z.number().min(0),
    axis: z.enum(["x", "y"]).optional(),
  }),
  /** Каждый `selector` лежит прямо в элементе, подходящем под `parent`. */
  z.object({
    type: z.literal("parentMatches"),
    selector: z.string().min(1),
    parent: z.string().min(1),
  }),
  /** Центр `selector` совпадает с центром `within` (с точностью `tolerance`). */
  z.object({
    type: z.literal("centered"),
    selector: z.string().min(1),
    within: z.string().min(1),
    tolerance: z.number().min(0).optional(),
  }),
  /** Все `selector` целиком помещаются в `within` по горизонтали. */
  z.object({
    type: z.literal("fitsWithin"),
    selector: z.string().min(1),
    within: z.string().min(1),
  }),
  /** Ширина `selector` не меньше доли `min` (0–1) от ширины `within`. */
  z.object({
    type: z.literal("widthRatio"),
    selector: z.string().min(1),
    within: z.string().min(1),
    min: z.number().min(0).max(1),
  }),
  /** Все `selector` одинаковой ширины. */
  z.object({
    type: z.literal("equalWidth"),
    selector: z.string().min(1),
    tolerance: z.number().min(0).optional(),
  }),
  /** Элементы `selector` занимают не меньше `min` строк. */
  z.object({
    type: z.literal("rowsAtLeast"),
    selector: z.string().min(1),
    min: z.number().int().min(1),
  }),
  /** Центры по вертикали совпадают с точностью `tolerance`. */
  z.object({
    type: z.literal("alignCenterY"),
    selectors: z.array(z.string().min(1)).min(2),
    tolerance: z.number().min(0).optional(),
  }),
  /** `selector` прижат к краю `within` (с учётом padding). */
  z.object({
    type: z.literal("atEdge"),
    selector: z.string().min(1),
    within: z.string().min(1),
    edge: z.enum(["left", "right"]),
    px: z.number().min(0),
  }),
  /** У `selector` внутренний отступ padding со всех 4 сторон не меньше `px`. */
  z.object({
    type: z.literal("paddingAtLeast"),
    selector: z.string().min(1),
    px: z.number().min(0),
  }),
  /** У `selector` есть видимая рамка толщиной не меньше `px`. */
  z.object({
    type: z.literal("borderAtLeast"),
    selector: z.string().min(1),
    px: z.number().min(1),
  }),
  /** У `selector` задан нужный `box-sizing` (`border-box` или `content-box`). */
  z.object({
    type: z.literal("boxSizing"),
    selector: z.string().min(1),
    value: z.enum(["border-box", "content-box"]),
  }),
]);

export type Check = z.infer<typeof CheckSchema>;

export const FixCodeTaskSchema = z.object({
  /** id уровня из entities/level (fc_*) */
  levelId: z.string().min(1),
  /** Какие вкладки можно править; остальные показываются только для чтения */
  editable: z.object({ html: z.boolean(), css: z.boolean() }),
  starter: z.object({ html: z.string(), css: z.string() }),
  /** Короткая цель: что должно получиться в итоге */
  goal: z.string().min(1),
  /** Контейнер, который подсвечивает переключатель «Коробки» */
  focus: z.string().min(1),
  /** Подсказки по шагам: сначала «куда смотреть», потом «в чём суть» */
  hints: z.array(z.string().min(1)).min(2).max(3),
  /** «Почему так работает» — показывается после успеха */
  explanation: z.string().min(1),
  checks: z.array(CheckSchema).min(1),
});

export type FixCodeTask = z.infer<typeof FixCodeTaskSchema>;

export interface CodeState {
  html: string;
  css: string;
}

export type CheckResult = { ok: true } | { ok: false; failures: string[] };
