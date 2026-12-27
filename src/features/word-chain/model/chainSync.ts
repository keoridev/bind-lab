import type { ChainGameState } from "./chainEngine";

/**
 * Номер хода партии. По нему оба компьютера одинаково решают, какое состояние верное,
 * даже если сообщения разминулись в пути. Иначе каждый принимал чужой итог и оба видели поражение.
 */
export interface ChainVersion {
  rev: number;
  /** Кто сделал ход. */
  by: string;
  /** Время истекло у соперника, и ход записан за него. Его собственный ход важнее. */
  forced: boolean;
}

export const NO_VERSION: ChainVersion = { rev: 0, by: "", forced: false };

/** Больше нуля — «a» новее. Ноль — это одно и то же состояние. */
export function compareVersions(a: ChainVersion, b: ChainVersion): number {
  if (a.rev !== b.rev) return a.rev - b.rev;
  if (a.forced !== b.forced) return a.forced ? -1 : 1;
  if (a.by === b.by) return 0;
  return a.by < b.by ? 1 : -1;
}

/**
 * Часы на компьютерах идут по-разному, поэтому передаём не время начала хода,
 * а сколько ход уже длится. Получатель считает начало по своим часам.
 */
export type ChainWire = ChainGameState & { version: ChainVersion; elapsedMs: number };

export function packChain(state: ChainGameState, version: ChainVersion, now = Date.now()): ChainWire {
  return { ...state, version, elapsedMs: Math.max(0, now - state.turnStartedAtMs) };
}

export function unpackChain(
  wire: ChainWire,
  now = Date.now()
): { state: ChainGameState; version: ChainVersion } {
  const { version, elapsedMs, ...state } = wire;
  return { state: { ...state, turnStartedAtMs: now - elapsedMs }, version };
}
