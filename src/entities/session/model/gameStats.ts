/** Счётчики игр: из них получаются наклейки. Рекорды сравниваются, остальное складывается. */
export interface GameStats {
  raceFinishes: number;
  raceWins: number;
  teamWins: number;
  chainWins: number;
  chainWords: number;
  classWins: number;
  fallBestWords: number;
  fallBestCombo: number;
  fallBestScore: number;
  /** Сколько раз возвращался в игру после обрыва связи. */
  comebacks: number;
  /** Игрушки на общих ёлках и сколько ёлок наряжено целиком. */
  treeToys: number;
  treesDone: number;
  /** Рекорды игр классом. */
  wordsBest: number;
  snowBest: number;
  typoBest: number;
  keysBest: number;
  snowmanBest: number;
}

export const EMPTY_GAME_STATS: GameStats = {
  raceFinishes: 0,
  raceWins: 0,
  teamWins: 0,
  chainWins: 0,
  chainWords: 0,
  classWins: 0,
  fallBestWords: 0,
  fallBestCombo: 0,
  fallBestScore: 0,
  comebacks: 0,
  treeToys: 0,
  treesDone: 0,
  wordsBest: 0,
  snowBest: 0,
  typoBest: 0,
  keysBest: 0,
  snowmanBest: 0,
};

const KEYS = Object.keys(EMPTY_GAME_STATS) as (keyof GameStats)[];
const LIMIT = 10_000_000;

export function sanitizeGameStats(raw: unknown): GameStats {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...EMPTY_GAME_STATS };
  for (const key of KEYS) {
    const v = src[key];
    if (typeof v === "number" && Number.isFinite(v) && v > 0) out[key] = Math.min(LIMIT, Math.floor(v));
  }
  return out;
}

/** Результат одной игры. */
export function addGameResult(stats: GameStats, result: Partial<GameStats>): GameStats {
  const out = { ...stats };
  for (const key of KEYS) {
    const v = result[key] ?? 0;
    out[key] = Math.min(LIMIT, key.includes("Best") ? Math.max(out[key], v) : out[key] + v);
  }
  return out;
}

/** Счётчики с двух компьютеров: берём большее, чтобы одно и то же не посчиталось дважды. */
export function mergeGameStats(a: GameStats, b: GameStats): GameStats {
  const out = { ...a };
  for (const key of KEYS) out[key] = Math.max(a[key], b[key]);
  return out;
}
