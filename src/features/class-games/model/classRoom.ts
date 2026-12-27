import type { RealtimeChannel } from "@supabase/supabase-js";
import type { ChainVersion } from "@/features/word-chain";
import { progressIntervalMs } from "@/features/word-duel";
import { type Banned, roomChannelName, supabase, trackPresence } from "@/shared/api";
import type { ClassGameId } from "./games";

export interface ClassPeer {
  id: string;
  name: string;
  joinedAt: number;
  /** Создал комнату: пока на связи, выбирает игры. */
  host: boolean;
  /** Учитель, который только смотрит. */
  spectator: boolean;
  /** Свой у каждого входа, даже после F5. */
  visit: number;
}

export interface ClassRound {
  id: number;
  seed: number;
  /** Когда можно начинать: раньше идёт отсчёт. */
  startedAtMs: number;
  /** Сколько игрушек нужно ёлке. */
  goal: number;
}

export interface ClassState {
  game: ClassGameId;
  /** null — выбирают игру. */
  round: ClassRound | null;
}

export type Scores = Record<string, number>;
export interface ScoreMessage {
  round: number;
  id: string;
  name: string;
  score: number;
  /** Раунд закончен: больше очков не будет. */
  final: boolean;
}

/** Вместо времени начала — сколько раунд уже идёт: часы у компьютеров разные. */
export interface ClassWire {
  version: ChainVersion;
  game: ClassGameId;
  round: (Omit<ClassRound, "startedAtMs"> & { elapsedMs: number }) | null;
  /** Счёт для вошедших посреди раунда. */
  scores: Scores;
  names: Record<string, string>;
}

export interface ClassRoomHandlers {
  onPresence: (peers: ClassPeer[]) => void;
  onState: (wire: ClassWire) => void;
  onScore: (message: ScoreMessage) => void;
  onStatus: (connected: boolean, reason?: string) => void;
  onKicked: () => void;
  onBans: (banned: Banned[]) => void;
}

export interface ClassRoomConnection {
  sendState: (wire: ClassWire) => void;
  /** urgent — ёлка наряжена этим словом: остальным надо узнать сейчас. */
  sendScore: (message: ScoreMessage, urgent?: boolean) => void;
  update: (self: ClassPeer) => void;
  kick: (id: string) => void;
  unkick: (id: string) => void;
  leave: () => void;
}

/**
 * Время выходит у всех сразу, и тридцать итогов разом превысили бы предел Supabase.
 * Поэтому каждый шлёт свой в случайный миг этого промежутка: вдвоём это доли секунды, классом до 12 секунд.
 */
export const finalSpreadMs = (roomSize: number): number => Math.min(12_000, progressIntervalMs(roomSize));

const isWire = (w: Partial<ClassWire> | undefined): w is ClassWire =>
  Boolean(w?.version && typeof w.game === "string" && w.scores && w.names && w.round !== undefined);

/** Одна комната на все игры классом: заходят один раз, а игры меняет ведущий. */
export function joinClassRoom(code: string, self: ClassPeer, handlers: ClassRoomHandlers): ClassRoomConnection | null {
  if (!supabase) return null;
  const client = supabase;
  let me = self;
  let left = false;
  const channel: RealtimeChannel = client.channel(roomChannelName("class", code), {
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

  const send = (event: string, payload: object) => void channel.send({ type: "broadcast", event, payload });

  // Счёт шлём не чаще, чем позволяет размер комнаты; в запасе всегда последний
  let latest: ScoreMessage | null = null;
  let sent: ScoreMessage | null = null;
  let lastSentAt = 0;
  let timer: number | undefined;
  const interval = () => progressIntervalMs(Object.keys(channel.presenceState()).length);
  const flush = () => {
    window.clearTimeout(timer);
    timer = undefined;
    if (!latest || left) return;
    lastSentAt = Date.now();
    sent = latest;
    send("score", latest);
  };

  channel
    .on("presence", { event: "sync" }, presence.emit)
    .on("broadcast", { event: "state" }, ({ payload }) => {
      const wire = payload as Partial<ClassWire> | undefined;
      if (isWire(wire)) handlers.onState(wire);
    })
    .on("broadcast", { event: "score" }, ({ payload }) => {
      const m = payload as Partial<ScoreMessage> | undefined;
      if (typeof m?.id === "string" && typeof m.score === "number" && typeof m.round === "number") {
        handlers.onScore({ round: m.round, id: m.id, name: String(m.name ?? ""), score: m.score, final: m.final === true });
      }
    })
    .subscribe(async (status, err) => {
      if (left) return;
      if (status === "SUBSCRIBED") {
        handlers.onStatus(true);
        await presence.track();
        // Связь могла пропасть под конец раунда: повторяем свой счёт
        flush();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        handlers.onStatus(false, err?.message ?? status);
      }
    });

  return {
    sendState: (wire) => send("state", wire),
    sendScore: (message, urgent = false) => {
      // Первые сообщения раунда разносим по времени, чтобы класс не слал их разом
      if (latest?.round !== message.round) lastSentAt = Date.now() - Math.random() * interval();
      latest = message;
      if (urgent) {
        flush();
        return;
      }
      if (message.final) {
        window.clearTimeout(timer);
        timer = undefined;
        // Этот счёт все уже знают
        if (sent?.round === message.round && sent.score === message.score) return;
        if (message.score === 0) return;
        timer = window.setTimeout(flush, Math.random() * finalSpreadMs(Object.keys(channel.presenceState()).length));
        return;
      }
      const wait = lastSentAt + interval() - Date.now();
      if (wait <= 0) flush();
      else timer ??= window.setTimeout(flush, wait);
    },
    update: (next) => {
      me = next;
      void presence.track();
    },
    kick: presence.kick,
    unkick: presence.unkick,
    leave: () => {
      presence.stop();
      left = true;
      window.clearTimeout(timer);
      void client.removeChannel(channel);
    },
  };
}
