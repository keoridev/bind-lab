import type { RealtimeChannel } from "@supabase/supabase-js";
import { roomChannelName, supabase } from "@/shared/api";
import type { ChainGameState } from "./chainEngine";

export interface ChainPresencePeer {
  id: string;
  name: string;
  joinedAt: number;
}

export interface ChainRoomHandlers {
  onPresence: (peers: ChainPresencePeer[]) => void;
  onStateSync: (state: ChainGameState) => void;
  onStatus: (connected: boolean, reason?: string) => void;
}

export interface ChainRoomConnection {
  broadcastState: (state: ChainGameState) => void;
  updatePresenceName: (name: string) => void;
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

  const emitPresence = () => {
    const raw = channel.presenceState<ChainPresencePeer>();
    const peers: ChainPresencePeer[] = [];
    for (const entries of Object.values(raw)) {
      const first = entries[0];
      if (!first) continue;
      peers.push({
        id: first.id,
        name: first.name,
        joinedAt: first.joinedAt ?? 0,
      });
    }
    // Порядок должен быть одинаковым у всех, даже если двое вошли в одну миллисекунду
    peers.sort((a, b) => a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1));
    handlers.onPresence(peers);
  };

  let left = false;

  channel
    .on("presence", { event: "sync" }, emitPresence)
    .on("presence", { event: "join" }, emitPresence)
    .on("presence", { event: "leave" }, emitPresence)
    .on("broadcast", { event: "chain_state" }, ({ payload }) => {
      if (payload) {
        handlers.onStateSync(payload as ChainGameState);
      }
    })
    .subscribe(async (status, err) => {
      if (left) return; // канал уже покинут: его «закрыт» не должен портить статус новой комнаты
      if (status === "SUBSCRIBED") {
        handlers.onStatus(true);
        await channel.track(self);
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
      void channel.track({ ...self, name });
    },
    leave: () => {
      left = true;
      void client.removeChannel(channel);
    },
  };
}
