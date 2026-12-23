export interface TreeSlot {
  x: number;
  y: number;
}

export const TREE_CENTER = 200;

/** Ярусы ёлки: верх, низ и полуширина у верхнего и нижнего края. */
export const TIERS = [
  { top: 44, bottom: 176, from: 0, to: 88 },
  { top: 132, bottom: 288, from: 40, to: 136 },
  { top: 236, bottom: 420, from: 72, to: 184 },
] as const;

/** Полуширина ёлки на высоте y: берём самый широкий из ярусов. */
export function halfWidthAt(y: number): number {
  return Math.max(
    0,
    ...TIERS.filter((t) => y >= t.top && y <= t.bottom).map(
      (t) => t.from + ((t.to - t.from) * (y - t.top)) / (t.bottom - t.top)
    )
  );
}

const ROWS = 11;
const FIRST_Y = 88;
const LAST_Y = 402;
/** Первая игрушка — на видном месте, посередине. */
const START_Y = 260;
/** Отступ от края веток, чтобы игрушка не свисала в воздухе. */
const EDGE = 16;

/**
 * Места для игрушек: ряды тем длиннее, чем шире ёлка.
 * Порядок — от самого свободного: каждая новая игрушка висит как можно дальше
 * от остальных, и ёлка смотрится нарядной при любом их числе.
 */
export function treeSlots(count: number): TreeSlot[] {
  if (count <= 0) return [];
  const rows = Array.from({ length: ROWS }, (_, i) => {
    const y = FIRST_Y + ((LAST_Y - FIRST_Y) * i) / (ROWS - 1);
    return { y, half: halfWidthAt(y) - EDGE, n: 0 };
  });
  // Каждое следующее место — туда, где сейчас просторнее всего
  for (let i = 0; i < count; i++) {
    rows.reduce((a, b) => (b.half / (b.n + 1) > a.half / (a.n + 1) ? b : a)).n++;
  }
  const free = rows.flatMap(({ y, half, n }, row) =>
    Array.from({ length: n }, (_, i) => ({
      x: TREE_CENTER + (n === 1 ? 0 : -half + (2 * half * i) / (n - 1)),
      // Чуть вверх-вниз, чтобы ряды не выглядели строчками
      y: y + (((i * 5 + row * 3) % 7) - 3),
    }))
  );
  const ordered: TreeSlot[] = [];
  const gap = free.map((s) => -Math.hypot(s.x - TREE_CENTER, s.y - START_Y));
  while (free.length > 0) {
    const best = gap.indexOf(Math.max(...gap));
    const [slot] = free.splice(best, 1);
    gap.splice(best, 1);
    ordered.push(slot);
    free.forEach((s, i) => {
      const d = Math.hypot(s.x - slot.x, s.y - slot.y);
      gap[i] = ordered.length === 1 ? d : Math.min(gap[i], d);
    });
  }
  return ordered;
}
