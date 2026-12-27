import type { RealtimeChannel } from "@supabase/supabase-js";
import { presentEntries, roomChannelName, supabase, trackPresence } from "@/shared/api";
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
  /** Ведущий убрал этот компьютер из комнаты. */
  onKicked: () => void;
}

export interface ChainRoomConnection {
  broadcastState: (wire: ChainWire) => void;
  updatePresenceName: (name: string) => void;
  /** Убрать участника из комнаты. */
  kick: (id: string) => void;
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
  const presence = trackPresence(channel, () => me);
  const emitPresence = () => {
    if (left) return;
    const raw = channel.presenceState<ChainPresencePeer>();
    const peers: ChainPresencePeer[] = [];
    const { list, kicked } = presentEntries(raw);
    if (presence.amKicked(kicked)) return handlers.onKicked();
    for (const first of list) {
      peers.push({
        id: first.id,
        name: first.name,
        joinedAt: first.joinedAt ?? 0,
        visit: first.visit ?? 0,
      });
    }
    // Порядок должен быть одинаковым у всех, даже если двое вошли в одну миллисекунду
    peers.sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    handlers.onPresence(peers);
  };

  channel
    .on("presence", { event: "sync" }, emitPresence)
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
    leave: () => {
      presence.stop();
      left = true;
      void client.removeChannel(channel);
    },
  };
}
