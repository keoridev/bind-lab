import type { DuelPlayerState } from "./duelClient";

/**
 * Сколько сообщений в секунду комната может потратить на прогресс.
 * У Supabase на бесплатном тарифе предел 100 на весь проект, и каждая доставка
 * каждому игроку считается отдельно. Остаток — на старт, финиш и вход в комнату.
 */
export const PROGRESS_EVENTS_PER_SECOND = 60;

/**
 * Как часто игроку сообщать свой прогресс. Сообщение стоит «отправка + доставка каждому»,
 * поэтому в большой комнате полоски обновляются реже. Финиш уходит почти сразу.
 */
export function progressIntervalMs(roomSize: number): number {
  const n = Math.max(1, roomSize);
  return Math.max(500, Math.round((n * (n + 1) * 1000) / PROGRESS_EVENTS_PER_SECOND));
}

/** Кто из участников гонки ещё печатает. Зашедшие посреди гонки не считаются. */
export function stillRacing(
  players: Record<string, DuelPlayerState>,
  racers: readonly string[]
): DuelPlayerState[] {
  return racers
    .map((id) => players[id])
    .filter((p) => p !== undefined && !p.isBot && p.finishedMs === null);
}

/** «Аня, Олег и ещё 3». */
export function shortNameList(names: readonly string[], max = 4): string {
  if (names.length <= max) return names.join(", ");
  return `${names.slice(0, max).join(", ")} и ещё ${names.length - max}`;
}
