import type { RealtimeChannel } from "@supabase/supabase-js";
import { type Banned, roomChannelName, supabase, trackPresence } from "@/shared/api";
import type { ChainWire } from "./chainSync";

export interface ChainPresencePeer {
  id: string;
  name: string;
  joinedAt: number;
  /** Свой у каждого входа, даже после F5. */
  visit: number;
}

export interface ChainRoomHandlers {
  onPresence: (peers: ChainPresencePeer[]) => void;
  onStateSync: (wire: ChainWire) => void;
  onStatus: (connected: boolean, reason?: string) => void;
  /** Ведущий убрал этого игрока: войти снова нельзя, пока он не вернёт. */
  onKicked: () => void;
  onBans: (banned: Banned[]) => void;
}

export interface ChainRoomConnection {
  broadcastState: (wire: ChainWire) => void;
  updatePresenceName: (name: string) => void;
  /** Убрать участника и не пускать обратно. */
  kick: (id: string) => void;
  /** Снова пустить. */
  unkick: (id: string) => void;
  leave: () => void;
}

/**
 * Подключает игроков к онлайн-комнате «Цепочки слов» через Supabase Realtime.
 * Состояние хода (текущая буква, попытки, сердечки, история слов) синхронизируется мгновенно.
 */
export function joinChainRoom(
  roomCode: string,
  self: ChainPresencePeer,
  handlers: ChainRoomHandlers
): ChainRoomConnection | null {
  if (!supabase) return null;

  const client = supabase;
  const channel: RealtimeChannel = client.channel(
    roomChannelName("chain", roomCode),
    {
      config: {
        broadcast: { self: false },
        presence: { key: self.id },
      },
    }
  );

  let me = self;
  let left = false;
  const presence = trackPresence(channel, roomCode, () => me, {
    onKicked: () => {
      if (!left) handlers.onKicked();
    },
    onBans: (banned) => {
      if (!left) handlers.onBans(banned);
    },
    onPresent: (present) => {
      if (left) return;
      const peers = present.map((p) => ({ id: p.id, name: p.name, joinedAt: p.joinedAt ?? 0, visit: p.visit ?? 0 }));
      // Порядок должен быть одинаковым у всех, даже если двое вошли в одну миллисекунду
      peers.sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
      handlers.onPresence(peers);
    },
  });

  channel
    .on("presence", { event: "sync" }, presence.emit)
    .on("broadcast", { event: "chain_state" }, ({ payload }) => {
      // Без номера хода состояние присылает только старая, необновлённая вкладка
      const wire = payload as Partial<ChainWire> | undefined;
      if (wire?.version) handlers.onStateSync(wire as ChainWire);
    })
    .subscribe(async (status, err) => {
      if (left) return; // канал уже покинут: его «закрыт» не должен портить статус новой комнаты
      if (status === "SUBSCRIBED") {
        handlers.onStatus(true);
        await presence.track();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        handlers.onStatus(false, err?.message ?? status);
      }
    });

  return {
    broadcastState: (state) => {
      void channel.send({
        type: "broadcast",
        event: "chain_state",
        payload: state,
      });
    },
    updatePresenceName: (name) => {
      me = { ...me, name };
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
