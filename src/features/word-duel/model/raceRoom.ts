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

/** Сколько ждём пропавшего ведущего: короткий обрыв связи не должен менять роль. */
export const LEADER_GRACE_MS = 6000;

/**
 * Кто ведёт комнату: создатель, а если его нет — тот, кто вошёл раньше всех.
 * Каждый компьютер считает сам по одному списку, поэтому ответ у всех одинаковый.
 */
export function pickLeader<T extends { id: string; host?: boolean; joinedAt?: number }>(
  present: readonly T[]
): T | null {
  const sorted = [...present].sort(
    (a, b) =>
      Number(Boolean(b.host)) - Number(Boolean(a.host)) ||
      // Два создателя — это он сам до и после обрыва: верим последнему входу
      ((a.joinedAt ?? 0) - (b.joinedAt ?? 0)) * (a.host ? -1 : 1) ||
      (a.id < b.id ? -1 : 1)
  );
  return sorted[0] ?? null;
}

const OWNED_ROOM_KEY = "bindlab-race-owner";

export interface OwnedRoom {
  code: string;
  spectator: boolean;
}

/** Комната, созданная в этой вкладке: после F5 создатель возвращается ведущим. */
export function readOwnedRoom(): OwnedRoom | null {
  try {
    const raw = JSON.parse(sessionStorage.getItem(OWNED_ROOM_KEY) ?? "null") as Partial<OwnedRoom> | null;
    return raw && typeof raw.code === "string"
      ? { code: raw.code, spectator: raw.spectator === true }
      : null;
  } catch {
    return null;
  }
}

export function writeOwnedRoom(room: OwnedRoom | null): void {
  try {
    if (room) sessionStorage.setItem(OWNED_ROOM_KEY, JSON.stringify(room));
    else sessionStorage.removeItem(OWNED_ROOM_KEY);
  } catch {
    // без sessionStorage после F5 создатель вернётся обычным игроком
  }
}
