/**
 * Маленький сервер Supabase Realtime в памяти для тестов: каналы, broadcast и presence.
 * Клиент в тестах настоящий, поэтому видны и его ошибки (например, двойная подписка).
 */
type Json = Record<string, unknown>;
type Message = [string | null, string | null, string, string, Json];

interface Topic {
  sockets: Map<FakeWebSocket, boolean>;
  presence: Record<string, { metas: Json[] }>;
}

const topics = new Map<string, Topic>();
let presenceRef = 0;
let broadcasts = 0;
const sockets = new Set<FakeWebSocket>();
const offline = new Set<unknown>();

/** Обрыв связи у одного компьютера: его сокеты закрываются, а новые не открываются. */
export function goOffline(owner: unknown): void {
  offline.add(owner);
  for (const s of [...sockets]) if (s.owner === owner) s.close();
}
export const goOnline = (owner: unknown) => void offline.delete(owner);

export function resetFakeRealtime(): void {
  topics.clear();
  sockets.clear();
  offline.clear();
  broadcasts = 0;
}

/** Сколько broadcast-сообщений отправили все компьютеры. */
export const broadcastCount = () => broadcasts;

function decode(raw: string | ArrayBuffer): Message {
  if (typeof raw === "string") return JSON.parse(raw) as Message;
  // Двоичный broadcast: байт типа, длины полей, сами поля и JSON в конце
  const bytes = new Uint8Array(raw);
  let offset = 7;
  const parts = [...bytes.subarray(1, 6)].map((n) => {
    const part = new TextDecoder().decode(bytes.subarray(offset, offset + n));
    offset += n;
    return part;
  });
  const payload = JSON.parse(new TextDecoder().decode(bytes.subarray(offset))) as Json;
  return [parts[0], parts[1], parts[2], "broadcast", { type: "broadcast", event: parts[3], payload }];
}

export class FakeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;
  readyState = 0;
  binaryType = "arraybuffer";
  bufferedAmount = 0;
  onopen: ((e: unknown) => void) | null = null;
  onclose: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  private keys = new Map<string, string>();

  /** Чей это сокет: каждый компьютер в тесте подставляет свой класс. */
  readonly owner: unknown = this.constructor;

  constructor(readonly url: string) {
    sockets.add(this);
    setTimeout(() => {
      if (offline.has(this.owner)) {
        this.readyState = 3;
        this.onclose?.({ code: 1006, reason: "", wasClean: false });
        return;
      }
      this.readyState = 1;
      this.onopen?.({});
    }, 1);
  }

  send(raw: string | ArrayBuffer): void {
    const [joinRef, ref, topic, event, payload] = decode(raw);
    const reply = () =>
      this.push([joinRef, ref, topic, "phx_reply", { status: "ok", response: { postgres_changes: [] } }]);
    if (event === "heartbeat") return reply();
    const room: Topic = topics.get(topic) ?? { sockets: new Map(), presence: {} };
    topics.set(topic, room);
    const config = (payload.config ?? {}) as { broadcast?: { self?: boolean }; presence?: { key?: string } };

    if (event === "phx_join") {
      room.sockets.set(this, Boolean(config.broadcast?.self));
      this.keys.set(topic, config.presence?.key ?? "");
      reply();
      this.push([null, null, topic, "presence_state", { ...room.presence }]);
    } else if (event === "phx_leave") {
      this.leave(topic);
      reply();
    } else if (event === "presence") {
      const key = this.keys.get(topic) ?? "";
      const old = room.presence[key];
      const next = { metas: [{ phx_ref: String(++presenceRef), ...(payload.payload as Json) }] };
      room.presence[key] = next;
      reply();
      for (const socket of room.sockets.keys()) {
        socket.push([null, null, topic, "presence_diff", { joins: { [key]: next }, leaves: old ? { [key]: old } : {} }]);
      }
    } else if (event === "broadcast") {
      broadcasts += 1;
      for (const [socket, self] of room.sockets) {
        if (socket !== this || self) socket.push([null, null, topic, "broadcast", payload]);
      }
    }
  }

  close(): void {
    sockets.delete(this);
    for (const topic of [...this.keys.keys()]) this.leave(topic);
    this.readyState = 3;
    setTimeout(() => this.onclose?.({ code: 1000, reason: "", wasClean: true }), 0);
  }

  private leave(topic: string): void {
    const room = topics.get(topic);
    const key = this.keys.get(topic);
    this.keys.delete(topic);
    if (!room || key === undefined) return;
    room.sockets.delete(this);
    const old = room.presence[key];
    if (!old) return;
    delete room.presence[key];
    for (const socket of room.sockets.keys()) {
      socket.push([null, null, topic, "presence_diff", { joins: {}, leaves: { [key]: old } }]);
    }
  }

  private push(message: Message): void {
    setTimeout(() => this.onmessage?.({ data: JSON.stringify(message) }), 1);
  }
}
