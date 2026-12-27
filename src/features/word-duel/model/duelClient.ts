import type { RealtimeChannel } from "@supabase/supabase-js";
import { presentEntries, roomChannelName, supabase, trackPresence } from "@/shared/api";
import { progressIntervalMs } from "./raceRoom";
import type { RaceRecord } from "./raceHistory";
import type { TeamMap } from "./teams";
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
  /** Создатель комнаты: пока он на связи, гонки запускает он. Приходит из presence. */
  host?: boolean;
  /** Когда вошёл в комнату: без создателя ведёт тот, кто пришёл раньше. */
  joinedAt?: number;
  /** Ведущий, который не печатает, а только смотрит. Такого игрока в гонке нет. */
  spectator?: boolean;
}

/** Что каждый участник сообщает остальным о себе. */
export interface DuelPresenceMeta {
  name: string;
  host: boolean;
  spectator: boolean;
  joinedAt: number;
}

export interface DuelRoundConfig {
  packId: WordPackId;
  wordCount: number;
  seed: number;
  startedAt: number;
  /** Кто участвует: зашедшие позже ждут следующую гонку. */
  racers: string[];
  /** Кто в какой команде; нет поля — каждый за себя. */
  teams?: TeamMap;
}

/** Прогресс с номером гонки, чтобы опоздавшее сообщение не попало в новую. */
export type DuelProgress = DuelPlayerState & { round: number };

/** Что ведущий рассказывает зашедшему посреди гонки. */
export interface DuelSync {
  config: DuelRoundConfig;
  players: DuelPlayerState[];
}

export type DuelPhase = "lobby" | "countdown" | "playing" | "finished";

export interface DuelRoomHandlers {
  onPresence: (players: DuelPlayerState[]) => void;
  onStart: (config: DuelRoundConfig) => void;
  onProgress: (player: DuelProgress) => void;
  onSync: (sync: DuelSync) => void;
  /** Прошлые гонки комнаты от ведущего — чтобы счёт у всех был одинаковый. */
  onHistory: (races: RaceRecord[], from: string) => void;
  onStatus: (connected: boolean, reason?: string) => void;
  /** Ведущий убрал этот компьютер из комнаты. */
  onKicked: () => void;
}

export interface DuelRoomConnection {
  sendStart: (config: DuelRoundConfig) => void;
  sendProgress: (player: DuelProgress) => void;
  sendSync: (sync: DuelSync) => void;
  sendHistory: (races: RaceRecord[]) => void;
  updatePresence: (meta: DuelPresenceMeta) => void;
  /** Убрать участника из комнаты. */
  kick: (id: string) => void;
  leave: () => void;
}

/**
 * Подключает игрока к комнате дуэли через Supabase Realtime (Broadcast + Presence).
 * Новые таблицы в БД не требуются — всё летит напрямую между браузерами.
 */
export function joinDuelRoom(
  roomCode: string,
  self: DuelPlayerState,
  initialMeta: DuelPresenceMeta,
  handlers: DuelRoomHandlers
): DuelRoomConnection | null {
  if (!supabase) return null;

  const client = supabase;
  let meta = initialMeta;
  const channel: RealtimeChannel = client.channel(
    roomChannelName("race", roomCode),
    {
      config: {
        broadcast: { self: true },
        presence: { key: self.id },
      },
    }
  );

  let left = false;
  const presence = trackPresence(channel, () => ({ id: self.id, ...meta }));
  const emitPresence = () => {
    if (left) return;
    const raw = channel.presenceState<{
      id: string;
      name: string;
      host?: boolean;
      spectator?: boolean;
      joinedAt?: number;
    }>();
    const list: DuelPlayerState[] = [];
    const { list: present, kicked } = presentEntries(raw);
    if (presence.amKicked(kicked)) return handlers.onKicked();
    for (const first of present) {
      list.push({
        id: first.id,
        name: first.name,
        host: Boolean(first.host),
        spectator: Boolean(first.spectator),
        joinedAt: Number(first.joinedAt ?? 0),
        progress: 0,
        wordIndex: 0,
        wpm: 0,
        accuracy: 100,
        finishedMs: null,
      });
    }
    handlers.onPresence(list);
  };

  // Прогресс шлём не чаще, чем позволяет размер комнаты; в запасе всегда последнее состояние
  let latest: DuelProgress | null = null;
  let lastSentAt = 0;
  let timer: number | undefined;

  const interval = () =>
    progressIntervalMs(Object.keys(channel.presenceState()).length);

  const flush = () => {
    window.clearTimeout(timer);
    timer = undefined;
    if (!latest || left) return;
    lastSentAt = Date.now();
    void channel.send({ type: "broadcast", event: "progress", payload: latest });
  };

  channel
    .on("presence", { event: "sync" }, emitPresence)
    .on("presence", { event: "join" }, emitPresence)
    .on("presence", { event: "leave" }, emitPresence)
    .on("broadcast", { event: "start" }, ({ payload }) => {
      if (payload) {
        window.clearTimeout(timer);
        timer = undefined;
        latest = null;
        // Первые сообщения игроков разносим по времени, чтобы класс не слал их разом
        lastSentAt = Date.now() + Math.random() * interval();
        handlers.onStart(payload as DuelRoundConfig);
      }
    })
    .on("broadcast", { event: "progress" }, ({ payload }) => {
      if (payload) {
        handlers.onProgress(payload as DuelProgress);
      }
    })
    .on("broadcast", { event: "sync" }, ({ payload }) => {
      if (payload) handlers.onSync(payload as DuelSync);
    })
    .on("broadcast", { event: "history" }, ({ payload }) => {
      const { races, from } = (payload ?? {}) as { races?: unknown; from?: unknown };
      if (Array.isArray(races)) handlers.onHistory(races as RaceRecord[], String(from ?? ""));
    })
    .subscribe(async (status, err) => {
      if (left) return; // канал уже покинут: его «закрыт» не должен портить статус новой комнаты
      if (status === "SUBSCRIBED") {
        handlers.onStatus(true);
        await presence.track();
        // Связь могла пропасть на финише: повторяем, иначе остальные будут ждать вечно
        flush();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        handlers.onStatus(false, err?.message ?? status);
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
      latest = player;
      if (player.finishedMs !== null) {
        // Время финиша уже измерено, поэтому небольшая задержка на место не влияет
        window.clearTimeout(timer);
        timer = window.setTimeout(flush, Math.random() * Math.min(2000, interval() / 3));
        return;
      }
      const wait = lastSentAt + interval() - Date.now();
      if (wait <= 0) flush();
      else timer ??= window.setTimeout(flush, wait);
    },
    sendSync: (sync) => {
      void channel.send({ type: "broadcast", event: "sync", payload: sync });
    },
    sendHistory: (races) => {
      void channel.send({ type: "broadcast", event: "history", payload: { races, from: self.id } });
    },
    updatePresence: (next) => {
      meta = next;
      void presence.track();
    },
    kick: presence.kick,
    leave: () => {
      presence.stop();
      left = true;
      window.clearTimeout(timer);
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
