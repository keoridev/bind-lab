import type { RealtimeChannel } from "@supabase/supabase-js";

interface Entry {
  id: string;
  joinedAt?: number;
  /** Свой у каждого входа. */
  visit?: number;
  /** Кого этот участник убрал из комнаты. */
  kicked?: string[];
}

/** Убираем вход, а не человека: по коду он может войти снова, а зависшая копия останется убранной. */
const entryKey = (p: Entry): string => `${p.id}:${p.visit ?? p.joinedAt ?? 0}`;

/**
 * Участники комнаты без тех, кого убрал ведущий. Список убранных едет вместе с самим ведущим,
 * поэтому его видят и вошедшие позже, а зависшему компьютеру отвечать не нужно.
 */
export function presentEntries<T extends Entry>(state: Record<string, T[]>): { list: T[]; kicked: Set<string> } {
  const all = Object.values(state).flatMap((entries) => entries.slice(-1));
  const kicked = new Set(all.flatMap((p) => (Array.isArray(p.kicked) ? p.kicked : [])));
  return { list: all.filter((p) => !kicked.has(entryKey(p))), kicked };
}

/** Присутствие в комнате: вход, выход при закрытии вкладки и список убранных. */
export function trackPresence<T extends Entry>(channel: RealtimeChannel, read: () => T) {
  const kicked = new Set<string>();
  const track = () => channel.track({ ...read(), kicked: [...kicked] });
  // Закрыли вкладку: говорим об этом сразу, а не ждём, пока сервер заметит
  const hide = () => void channel.untrack();
  const show = (e: PageTransitionEvent) => {
    if (e.persisted) void track();
  };
  window.addEventListener("pagehide", hide);
  window.addEventListener("pageshow", show);
  return {
    track,
    /** Меня убрали? */
    amKicked: (out: ReadonlySet<string>) => out.has(entryKey(read())),
    kick: (id: string) => {
      for (const p of channel.presenceState<Entry>()[id] ?? []) kicked.add(entryKey(p));
      void track();
    },
    stop: () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", show);
    },
  };
}
