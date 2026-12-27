export type SnowKind = "flake" | "gift" | "ball";

export interface SnowTarget {
  id: number;
  kind: SnowKind;
  /** Место на поле, доли от 0 до 1. */
  x: number;
  y: number;
}

export const SNOW_POINTS: Record<SnowKind, number> = { flake: 1, gift: 2, ball: 3 };
/** Всегда по столько на поле: ждать нечего. */
const LAYOUT: readonly SnowKind[] = ["flake", "flake", "flake", "gift", "ball"];
/** Внизу посередине мешок, туда ничего не кладём. */
const MAX_Y = 0.6;
const GAP = 0.17;

function place(rest: readonly SnowTarget[], rand: () => number): { x: number; y: number } {
  let best = { x: 0.5, y: 0.3 };
  let bestGap = -1;
  for (let i = 0; i < 24; i += 1) {
    const spot = { x: 0.07 + rand() * 0.86, y: 0.1 + rand() * (MAX_Y - 0.1) };
    const gap = Math.min(1, ...rest.map((t) => Math.hypot(t.x - spot.x, t.y - spot.y)));
    if (gap > bestGap) {
      best = spot;
      bestGap = gap;
    }
    if (gap >= GAP * 1.6) break;
  }
  return best;
}

export function startSnow(rand: () => number): SnowTarget[] {
  return LAYOUT.reduce<SnowTarget[]>((list, kind, id) => [...list, { id, kind, ...place(list, rand) }], []);
}

/** Поймали: на его месте в списке новая цель того же вида, но в другой точке. */
export function catchSnow(list: readonly SnowTarget[], id: number, rand: () => number): SnowTarget[] {
  const nextId = Math.max(...list.map((t) => t.id)) + 1;
  const rest = list.filter((t) => t.id !== id);
  return list.map((t) => (t.id === id ? { id: nextId, kind: t.kind, ...place([...rest, t], rand) } : t));
}
