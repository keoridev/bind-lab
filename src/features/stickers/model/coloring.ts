/** Фигура на листе. Цветные красят, чёрные глазки и линии остаются как есть. */
export interface ColoringShape {
  d: string;
  t?: string;
  /** Цвет на образце. Есть только у того, что можно закрасить. */
  c?: string;
  /** Толщина обводки. */
  o?: number;
  /** Чёрная деталь. */
  k?: 1;
  /** Мелкая белая деталь: пальцем не попасть, поэтому её не красят. */
  w?: 1;
  /** Просто линия такой толщины. */
  l?: number;
}

export interface ColoringPage {
  id: string;
  title: string;
  /** Сколько наклеек нужно, чтобы страница открылась. */
  need: number;
  layers: { t: string; p: ColoringShape[] }[];
}

export const PAGE_W = 120;
export const PAGE_H = 90;
/** Обычный размер приклеенной наклейки на листе. */
export const STICKER_SIZE = 22;
/** Белый край, как у вырезанной. Стилем, а не классом: иначе не попадёт в скачанную картинку. */
export const STICKER_EDGE = {
  filter: "drop-shadow(.5px 0 0 #fff) drop-shadow(-.5px 0 0 #fff) drop-shadow(0 .5px 0 #fff) drop-shadow(0 -.5px 0 #fff) drop-shadow(0 .2px .3px rgb(0 0 0 / .5))",
};

let cache: Promise<ColoringPage[]> | null = null;
/** Рисунки тяжёлые, поэтому грузятся вместе с книгой, а не со всем сайтом. */
export function loadColoringPages(): Promise<ColoringPage[]> {
  cache ??= import("../data/coloringPages.json").then((m) => m.default as ColoringPage[]);
  return cache;
}

export const regionCount = (page: ColoringPage): number =>
  page.layers.reduce((n, l) => n + l.p.filter((s) => s.c).length, 0);

export interface Paint {
  id: number;
  name: string;
  /** Обычный цвет. У особых красок вместо него рисунок. */
  color?: string;
  special?: "gold" | "rainbow" | "dots" | "space";
  /** Сколько наклеек (или золотых наклеек) нужно собрать. */
  need?: number;
  needLegend?: number;
}

export const PAINTS: readonly Paint[] = [
  { id: 1, name: "Красная", color: "#f8312f" },
  { id: 2, name: "Оранжевая", color: "#ff8a1f" },
  { id: 3, name: "Жёлтая", color: "#ffd234" },
  { id: 4, name: "Салатовая", color: "#a4dc3c" },
  { id: 5, name: "Зелёная", color: "#26b34b" },
  { id: 6, name: "Тёмно-зелёная", color: "#0f7a4a" },
  { id: 7, name: "Мятная", color: "#8fe8c4" },
  { id: 8, name: "Голубая", color: "#8fd6ff" },
  { id: 9, name: "Синяя", color: "#2f7de1" },
  { id: 10, name: "Тёмно-синяя", color: "#33306b" },
  { id: 11, name: "Фиолетовая", color: "#8b5cf6" },
  { id: 12, name: "Сиреневая", color: "#d3bdff" },
  { id: 13, name: "Розовая", color: "#ff8fc0" },
  { id: 14, name: "Малиновая", color: "#d6146a" },
  { id: 15, name: "Бежевая", color: "#ffdfb5" },
  { id: 16, name: "Рыжая", color: "#d98a4b" },
  { id: 17, name: "Коричневая", color: "#7d4e32" },
  { id: 18, name: "Светло-серая", color: "#dcdce4" },
  { id: 19, name: "Серая", color: "#8e8e9a" },
  { id: 20, name: "Чёрная", color: "#33333a" },
  { id: 100, name: "В горошек", special: "dots", need: 10 },
  { id: 101, name: "Радуга", special: "rainbow", need: 25 },
  { id: 102, name: "Космос", special: "space", need: 45 },
  { id: 103, name: "Золото", special: "gold", needLegend: 1 },
];

export const paintById = new Map(PAINTS.map((p) => [p.id, p]));

export function paintOpen(paint: Paint, got: number, legends: number): boolean {
  return got >= (paint.need ?? 0) && legends >= (paint.needLegend ?? 0);
}

export function paintNeed(paint: Paint): string {
  return paint.needLegend ? "Нужна золотая наклейка" : `Откроется за ${paint.need} наклеек`;
}
