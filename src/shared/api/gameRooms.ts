import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** Игры с комнатами по коду. */
export type RoomKind = "chain" | "race" | "party" | "class";

const CHANNEL_PREFIX: Record<RoomKind, string> = { chain: "chain", race: "duel", party: "party", class: "class" };

/** Имя Realtime-канала комнаты. Одно место для всех игр, чтобы код не «разъезжался». */
export function roomChannelName(kind: RoomKind, code: string): string {
  return `bindlab-${CHANNEL_PREFIX[kind]}-${code.toUpperCase()}`;
}

export interface RoomLookup {
  /** Удалось ли вообще проверить (есть связь с сервером). */
  checked: boolean;
  /** В какой игре сейчас есть люди с таким кодом; null — такой комнаты нет. */
  kind: RoomKind | null;
}

const KINDS: RoomKind[] = ["chain", "race", "party", "class"];

/**
 * Узнаёт, существует ли комната с таким кодом и в какой она игре.
 * Отдельной таблицы комнат нет, поэтому «комната есть» = в её канале сейчас кто-то присутствует.
 * Если связи нет за отведённое время, возвращает checked: false — вход не блокируем.
 */
export function findRoom(
  code: string,
  options: { client?: SupabaseClient | null; timeoutMs?: number } = {},
): Promise<RoomLookup> {
  const client = options.client === undefined ? supabase : options.client;
  const timeoutMs = options.timeoutMs ?? 4000;
  if (!client) return Promise.resolve({ checked: false, kind: null });
  const sb = client;

  return new Promise<RoomLookup>((resolve) => {
    const channels: RealtimeChannel[] = [];
    const empty = new Set<RoomKind>();
    let done = false;

    const finish = (result: RoomLookup) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      for (const ch of channels) void sb.removeChannel(ch);
      resolve(result);
    };

    const timer = window.setTimeout(
      () => finish({ checked: false, kind: null }),
      timeoutMs,
    );

    for (const kind of KINDS) {
      const probeId = `probe-${Math.random().toString(36).slice(2, 10)}`;
      const channel = sb.channel(roomChannelName(kind, code), {
        config: { presence: { key: probeId } },
      });
      channels.push(channel);
      channel
        .on("presence", { event: "sync" }, () => {
          const count = Object.keys(channel.presenceState()).length;
          if (count > 0) {
            finish({ checked: true, kind });
          } else {
            empty.add(kind);
            if (empty.size === KINDS.length)
              finish({ checked: true, kind: null });
          }
        })
        .subscribe();
    }
  });
}

/**
 * Подбирает код, который сейчас не занят ни в одной из игр, чтобы код всегда вёл в одну комнату.
 * Если проверить не удалось (нет связи), берёт первый сгенерированный.
 */
export async function createFreeRoomCode(
  generate: () => string,
): Promise<string> {
  let code = generate();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const lookup = await findRoom(code, { timeoutMs: 2500 });
    if (!lookup.checked || lookup.kind === null) return code;
    code = generate();
  }
  return code;
}
