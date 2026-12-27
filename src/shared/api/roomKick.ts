import type { RealtimeChannel } from "@supabase/supabase-js";
import { deviceId } from "@/shared/lib/playerSeat";

/** Кого ведущий убрал. */
export interface Banned {
  id: string;
  name: string;
  /** Компьютер: новая вкладка не поможет войти снова. */
  device?: string;
}

/** Список убранных с номером правки: верен тот, что новее. */
export interface BanList {
  rev: number;
  list: Banned[];
}

export interface RoomEntry {
  id: string;
  name: string;
  joinedAt?: number;
  /** Свой у каждого входа. */
  visit?: number;
  device?: string;
  bans?: BanList;
}

const EMPTY: BanList = { rev: 0, list: [] };
const visitOf = (p: RoomEntry) => p.visit ?? p.joinedAt ?? 0;

/** По одной записи на игрока: у зависшей копии и вернувшегося один номер, верим последнему входу. */
export function latestEntries<T extends RoomEntry>(state: Record<string, T[]>): T[] {
  return Object.values(state).flatMap((entries) =>
    entries.length === 0 ? [] : [entries.reduce((a, b) => (visitOf(b) >= visitOf(a) ? b : a))],
  );
}

export function newestBans(entries: readonly RoomEntry[], known: BanList): BanList {
  return entries.reduce<BanList>(
    (best, p) => (p.bans && Array.isArray(p.bans.list) && p.bans.rev > best.rev ? p.bans : best),
    known,
  );
}

/** Список переживает F5 ведущего. */
function storage(room: string) {
  const key = "bindlab-room-bans";
  return {
    load(): BanList {
      try {
        const raw = JSON.parse(sessionStorage.getItem(key) ?? "null") as (BanList & { room?: string }) | null;
        return raw?.room === room && Array.isArray(raw.list) ? { rev: raw.rev, list: raw.list } : EMPTY;
      } catch {
        return EMPTY;
      }
    },
    save(bans: BanList) {
      try {
        sessionStorage.setItem(key, JSON.stringify({ ...bans, room }));
      } catch {
        // без хранилища список живёт, пока в комнате кто-то есть
      }
    },
  };
}

export interface PresenceHandlers<T> {
  onPresent: (list: T[]) => void;
  onBans: (banned: Banned[]) => void;
  /** Этого игрока убрали, или он пробует войти после этого. */
  onKicked: () => void;
}

/**
 * Присутствие в комнате: вход, выход при закрытии вкладки и список убранных.
 * Список едет вместе с одним из участников. Он знаком всем, поэтому не пропадёт, когда ведущий выйдет.
 */
export function trackPresence<T extends RoomEntry>(
  channel: RealtimeChannel,
  room: string,
  read: () => T,
  handlers: PresenceHandlers<T>,
) {
  const store = storage(room);
  let bans = store.load();
  /** Какую правку списка несу я сам. */
  let carried = 0;
  let entered = false;
  const track = () => channel.track({ ...read(), device: deviceId(), ...(carried > 0 ? { bans } : {}) });
  const carry = () => {
    carried = bans.rev;
    void track();
  };

  const emit = () => {
    const me = read();
    const entries = latestEntries(channel.presenceState<T>());
    const newest = newestBans(entries, bans);
    if (newest !== bans) {
      bans = newest;
      store.save(bans);
    }
    // Компьютер проверяем только при входе: иначе ведущий, открывший вторую вкладку, выгнал бы и себя
    const out = bans.list.some((b) => b.id === me.id || (!entered && b.device === deviceId()));
    if (out) {
      handlers.onKicked();
      return;
    }
    if (entries.some((p) => p.id === me.id)) entered = true;
    const banned = new Set(bans.list.map((b) => b.id));
    const present = entries.filter((p) => !banned.has(p.id));
    // Тот, кто нёс список, вышел: дальше несёт самый старший
    if (bans.rev > 0 && carried !== bans.rev && !present.some((p) => p.bans?.rev === bans.rev)) {
      const oldest = [...present].sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0) || (a.id < b.id ? -1 : 1))[0];
      if (oldest?.id === me.id) carry();
    }
    handlers.onBans(bans.list);
    handlers.onPresent(present);
  };

  const change = (list: Banned[]) => {
    bans = { rev: bans.rev + 1, list };
    store.save(bans);
    carry();
    emit();
  };

  // Закрыли вкладку: говорим об этом сразу, а не ждём, пока сервер заметит
  const hide = () => void channel.untrack();
  const show = (e: PageTransitionEvent) => {
    if (e.persisted) void track();
  };
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);
  return {
    track,
    emit,
    kick: (id: string) => {
      const found = latestEntries(channel.presenceState<T>()).find((p) => p.id === id);
      const device = found?.device === deviceId() ? undefined : found?.device;
      change([...bans.list.filter((b) => b.id !== id), { id, name: found?.name ?? "Игрок", device }]);
    },
    unkick: (id: string) => change(bans.list.filter((b) => b.id !== id)),
    stop: () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
    },
  };
}
