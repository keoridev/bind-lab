import { profileKey } from "./profile";

const ROOM_GAMES = ["race", "chain", "party", "class"] as const;
export type RoomGame = (typeof ROOM_GAMES)[number];

/** Место в комнате: по нему ребёнок возвращается тем же игроком, а не новым. */
export interface RoomSeat {
  game: RoomGame;
  room: string;
  id: string;
  joinedAt: number;
  /** Создал комнату. */
  host: boolean;
  spectator: boolean;
  /** Когда был в комнате последний раз. */
  at: number;
}

const ID_KEY = profileKey("bindlab-player-id");
const SEAT_KEY = profileKey("bindlab-room-seat");
/** Дольше урока место не храним. */
const SEAT_LIFE_MS = 2 * 60 * 60 * 1000;

function newId(): string {
  try {
    return crypto.randomUUID().slice(0, 8);
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function parseSeat(raw: string | null): RoomSeat | null {
  try {
    const s = JSON.parse(raw ?? "null") as Partial<RoomSeat> | null;
    if (!s || typeof s.room !== "string" || typeof s.id !== "string" || typeof s.joinedAt !== "number") return null;
    if (!s.game || !ROOM_GAMES.includes(s.game)) return null;
    const at = typeof s.at === "number" ? s.at : 0;
    if (Date.now() - at > SEAT_LIFE_MS) return null;
    return { game: s.game, room: s.room, id: s.id, joinedAt: s.joinedAt, host: s.host === true, spectator: s.spectator === true, at };
  } catch {
    return null;
  }
}

function read(store: "sessionStorage" | "localStorage", key: string): string | null {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}

/** Номер компьютера: один на все вкладки ученика. */
export function deviceId(): string {
  const saved = read("localStorage", ID_KEY);
  if (saved) return saved;
  const id = newId();
  try {
    localStorage.setItem(ID_KEY, id);
  } catch {
    // без localStorage номер живёт, пока открыта вкладка
  }
  return id;
}

export function isReload(): boolean {
  const [nav] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return nav?.type === "reload";
}

/** Занимает номер, пока вкладка открыта. false — с ним уже играет соседняя вкладка. */
function lockId(id: string): Promise<boolean> {
  return new Promise((resolve) => {
    navigator.locks
      .request(`bindlab-player-${id}`, { ifAvailable: true }, (lock) => {
        resolve(lock !== null);
        return lock ? new Promise<void>(() => {}) : undefined;
      })
      .catch(() => resolve(false));
  });
}

let claimed: string | null = null;
let claiming: Promise<string> | null = null;

async function claim(): Promise<string> {
  const mine = parseSeat(read("sessionStorage", SEAT_KEY))?.id;
  // Старый браузер не умеет проверять соседние вкладки: номер сохраняется только после F5
  if (!("locks" in navigator)) return isReload() && mine ? mine : newId();
  for (const id of new Set([mine, deviceId()])) {
    if (id && (await lockId(id))) return id;
  }
  return newId();
}

/**
 * Номер игрока этой вкладки. Он постоянный, поэтому после обрыва связи или закрытия вкладки
 * комната узнаёт ребёнка. Во второй вкладке номер другой: это ещё один игрок.
 */
export function claimPlayerId(): Promise<string> {
  claiming ??= claim().then((id) => (claimed = id));
  return claiming;
}

export const playerIdOfTab = (): string => (claimed ??= newId());

/** Моё место в этой комнате, если я в ней уже был. */
export function readSeat(game: RoomGame, room: string): RoomSeat | null {
  for (const store of ["sessionStorage", "localStorage"] as const) {
    const seat = parseSeat(read(store, SEAT_KEY));
    if (seat && seat.game === game && seat.room === room && seat.id === playerIdOfTab()) return seat;
  }
  return null;
}

/** Последняя комната на этом компьютере: в неё зовём вернуться. */
export const lastSeat = (): RoomSeat | null => parseSeat(read("localStorage", SEAT_KEY));

export function writeSeat(seat: Omit<RoomSeat, "at">): void {
  try {
    const raw = JSON.stringify({ ...seat, at: Date.now() });
    sessionStorage.setItem(SEAT_KEY, raw);
    localStorage.setItem(SEAT_KEY, raw);
  } catch {
    // без хранилища игрок после F5 войдёт как новый
  }
}

/** Комнаты больше нет: возвращаться некуда. */
export function forgetSeat(room: string): void {
  for (const store of ["sessionStorage", "localStorage"] as const) {
    if (parseSeat(read(store, SEAT_KEY))?.room !== room) continue;
    try {
      window[store].removeItem(SEAT_KEY);
    } catch {
      // ignore
    }
  }
}
