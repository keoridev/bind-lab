import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { findRoom, roomChannelName } from "./gameRooms";

type Fake = { occupied: Record<string, boolean> };

/** Мини-подделка Supabase: presence-канал, в котором «кто-то есть» только у нужных имён. */
function fakeClient({ occupied }: Fake): SupabaseClient {
  return {
    channel: (name: string) => {
      let onSync: () => void = () => {};
      const ch = {
        on: (_t: string, _f: unknown, cb: () => void) => {
          onSync = cb;
          return ch;
        },
        subscribe: () => {
          queueMicrotask(() => onSync());
          return ch;
        },
        presenceState: () => (occupied[name] ? { someone: [{}] } : {}),
      };
      return ch;
    },
    removeChannel: () => Promise.resolve("ok"),
  } as unknown as SupabaseClient;
}

describe("findRoom", () => {
  it("находит гонку по коду", async () => {
    const client = fakeClient({
      occupied: { [roomChannelName("race", "4821")]: true },
    });
    expect(await findRoom("4821", { client })).toEqual({
      checked: true,
      kind: "race",
    });
  });

  it("находит цепочку слов по коду", async () => {
    const client = fakeClient({
      occupied: { [roomChannelName("chain", "1234")]: true },
    });
    expect(await findRoom("1234", { client })).toEqual({
      checked: true,
      kind: "chain",
    });
  });

  it("находит цепочку всем классом по коду", async () => {
    const client = fakeClient({
      occupied: { [roomChannelName("party", "5678")]: true },
    });
    expect(await findRoom("5678", { client })).toEqual({
      checked: true,
      kind: "party",
    });
  });

  it("говорит, что комнаты нет, если все каналы пусты", async () => {
    const client = fakeClient({ occupied: {} });
    expect(await findRoom("9999", { client })).toEqual({
      checked: true,
      kind: null,
    });
  });

  it("без клиента не блокирует вход", async () => {
    expect(await findRoom("1111", { client: null })).toEqual({
      checked: false,
      kind: null,
    });
  });
});
