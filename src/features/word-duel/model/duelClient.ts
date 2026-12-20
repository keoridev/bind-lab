import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/shared/api";
import type { WordPackId } from "./wordPacks";

export interface DuelPlayerState {
  id: string;
  name: string;
  isBot?: boolean;
  progress: number; // 0..100
  wordIndex: number;
  wpm: number;
  accuracy: number;
  finishedMs: number | null;
}

export interface DuelRoundConfig {
  packId: WordPackId;
  wordCount: number;
  seed: number;
  startedAt: number;
}

export type DuelPhase = "lobby" | "countdown" | "playing" | "finished";

export interface DuelRoomHandlers {
  onPresence: (players: DuelPlayerState[]) => void;
  onStart: (config: DuelRoundConfig) => void;
  onProgress: (player: DuelPlayerState) => void;
  onStatus: (connected: boolean) => void;
}

export interface DuelRoomConnection {
  sendStart: (config: DuelRoundConfig) => void;
  sendProgress: (player: DuelPlayerState) => void;
  updatePresenceName: (name: string) => void;
  leave: () => void;
}

/**
 * Подключает игрока к комнате дуэли через Supabase Realtime (Broadcast + Presence).
 * Новые таблицы в БД не требуются — всё летит напрямую между браузерами.
 */
export function joinDuelRoom(
  roomCode: string,
  self: DuelPlayerState,
  handlers: DuelRoomHandlers
): DuelRoomConnection | null {
  if (!supabase) return null;

  const client = supabase;
  const channel: RealtimeChannel = client.channel(
    `bindlab-duel-${roomCode.toUpperCase()}`,
    {
      config: {
        broadcast: { self: true },
        presence: { key: self.id },
      },
    }
  );

  const emitPresence = () => {
    const raw = channel.presenceState<{
      id: string;
      name: string;
    }>();
    const list: DuelPlayerState[] = [];
    for (const entries of Object.values(raw)) {
      const first = entries[0];
      if (!first) continue;
      list.push({
        id: first.id,
        name: first.name,
        progress: 0,
        wordIndex: 0,
        wpm: 0,
        accuracy: 100,
        finishedMs: null,
      });
    }
    handlers.onPresence(list);
  };

  channel
    .on("presence", { event: "sync" }, emitPresence)
    .on("presence", { event: "join" }, emitPresence)
    .on("presence", { event: "leave" }, emitPresence)
    .on("broadcast", { event: "start" }, ({ payload }) => {
      if (payload) {
        handlers.onStart(payload as DuelRoundConfig);
      }
    })
    .on("broadcast", { event: "progress" }, ({ payload }) => {
      if (payload) {
        handlers.onProgress(payload as DuelPlayerState);
      }
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        handlers.onStatus(true);
        await channel.track({ id: self.id, name: self.name });
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        handlers.onStatus(false);
      }
    });

  return {
    sendStart: (config) => {
      void channel.send({
        type: "broadcast",
        event: "start",
        payload: config,
      });
    },
    sendProgress: (player) => {
      void channel.send({
        type: "broadcast",
        event: "progress",
        payload: player,
      });
    },
    updatePresenceName: (name) => {
      void channel.track({ id: self.id, name });
    },
    leave: () => {
      void client.removeChannel(channel);
    },
  };
}

export function createPlayerId(): string {
  try {
    return crypto.randomUUID().slice(0, 8);
  } catch {
    return `p-${Math.random().toString(36).slice(2, 10)}`;
  }
}
