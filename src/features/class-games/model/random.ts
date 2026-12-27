import { mulberry32 } from "@/features/word-duel";

/** Одинаковый порядок у всех, у кого одинаковое число. */
export function shuffledBy<T>(list: readonly T[], seed: number): T[] {
  const rand = mulberry32(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Число из номера игрока: у соседей по парте слова идут в разном порядке. */
export function seedFor(seed: number, playerId: string): number {
  let h = seed >>> 0;
  for (const ch of playerId) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return h;
}

export const newSeed = (): number => Math.floor(Math.random() * 1_000_000_000) + 1;
