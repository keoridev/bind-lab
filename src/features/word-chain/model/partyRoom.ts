import type { RealtimeChannel } from "@supabase/supabase-js";
import { type Banned, roomChannelName, supabase, trackPresence } from "@/shared/api";
import { type ChainVersion } from "./chainSync";
import type { PartyState } from "./partyEngine";

export interface PartyPeer {
  id: string;
  name: string;
  joinedAt: number;
  /** Создал комнату: пока на связи, ведёт игру. */
  host: boolean;
  /** Учитель, который только смотрит. */
  spectator: boolean;
  /** Свой у каждого входа, даже после F5. */
  visit: number;
}

/** Состояние партии в пути: вместо времени начала хода — сколько он уже длится. */
export type PartyWire = PartyState & { version: ChainVersion; elapsedMs: number };

export interface PartyRoomHandlers {
  onPresence: (peers: PartyPeer[]) => void;
  onState: (wire: PartyWire) => void;
  /** Слово от игрока ведущему. */
  onWord: (playerId: string, word: string) => void;
  onStatus: (connected: boolean, reason?: string) => void;
  /** Ведущий убрал этого игрока: войти снова нельзя, пока он не вернёт. */
  onKicked: () => void;
  onBans: (banned: Banned[]) => void;
}

export interface PartyRoomConnection {
  sendState: (wire: PartyWire) => void;
  sendWord: (playerId: string, word: string) => void;
  update: (self: PartyPeer) => void;
  /** Убрать участника и не пускать обратно. */
  kick: (id: string) => void;
  /** Снова пустить. */
  unkick: (id: string) => void;
  leave: () => void;
}

/** Комната цепочки всем классом. Слова проверяет и ходы считает один компьютер — ведущего. */
export function joinPartyRoom(
  code: string,
  self: PartyPeer,
  handlers: PartyRoomHandlers,
): PartyRoomConnection | null {
  if (!supabase) return null;
  const client = supabase;
  let me = self;
  let left = false;
  const channel: RealtimeChannel = client.channel(roomChannelName("party", code), {
    config: { broadcast: { self: false }, presence: { key: self.id } },
  });

  const presence = trackPresence(channel, code, () => me, {
    onKicked: () => {
      if (!left) handlers.onKicked();
    },
    onBans: (banned) => {
      if (!left) handlers.onBans(banned);
    },
    onPresent: (present) => {
      if (left) return;
      const peers = present.map((p) => ({
        id: p.id,
        name: p.name,
        joinedAt: p.joinedAt ?? 0,
        host: Boolean(p.host),
        spectator: Boolean(p.spectator),
        visit: p.visit ?? 0,
      }));
      peers.sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
      handlers.onPresence(peers);
    },
  });

  channel
    .on("presence", { event: "sync" }, presence.emit)
    .on("broadcast", { event: "state" }, ({ payload }) => {
      const wire = payload as Partial<PartyWire> | undefined;
      if (wire?.version && Array.isArray(wire.players)) handlers.onState(wire as PartyWire);
    })
    .on("broadcast", { event: "word" }, ({ payload }) => {
      const { id, word } = (payload ?? {}) as { id?: unknown; word?: unknown };
      if (typeof id === "string" && typeof word === "string") handlers.onWord(id, word.slice(0, 60));
    })
    .subscribe(async (status, err) => {
      if (left) return;
      if (status === "SUBSCRIBED") {
        handlers.onStatus(true);
        await presence.track();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        handlers.onStatus(false, err?.message ?? status);
      }
    });

  const send = (event: string, payload: object) => void channel.send({ type: "broadcast", event, payload });
  return {
    sendState: (wire) => send("state", wire),
    sendWord: (id, word) => send("word", { id, word }),
    update: (next) => {
      me = next;
      void presence.track();
    },
    kick: presence.kick,
    unkick: presence.unkick,
    leave: () => {
      presence.stop();
      left = true;
      void client.removeChannel(channel);
    },
  };
}
