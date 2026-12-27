import { useEffect, useRef } from "react";
import { profileKey } from "./profile";

const KEY = profileKey("bindlab-open-game");
/** Дольше перемены незаконченную игру не храним. */
const LIFE_MS = 30 * 60 * 1000;
/** Если с этой игрой страница не открывается, после стольких попыток начинаем с чистой. */
const MAX_TRIES = 3;

interface Kept {
  /** Какая игра: «solo:tree», «race:4821». */
  place: string;
  at: number;
  tries: number;
  data: unknown;
}

/** undefined — вкладка ещё не заглядывала в хранилище. */
let kept: Kept | null | undefined;

function store(next: Kept | null): void {
  try {
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  } catch {
    // без хранилища после F5 игра начнётся заново
  }
}

function load(): Kept | null {
  if (kept !== undefined) return kept;
  kept = null;
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Kept> | null;
    if (raw && typeof raw.place === "string" && typeof raw.at === "number" && raw.data) {
      const tries = (raw.tries ?? 0) + 1;
      kept = tries > MAX_TRIES ? null : { place: raw.place, at: raw.at, data: raw.data, tries };
    }
  } catch {
    // испорченная запись — всё равно что никакой
  }
  store(kept);
  return kept;
}

/** Игра, которую прервало обновление страницы. awayMs — сколько страницы не было. */
export function readOpenGame<T>(place: string): { data: T; awayMs: number } | null {
  const now = load();
  if (!now || now.place !== place) return null;
  const awayMs = Math.max(0, Date.now() - now.at);
  return awayMs < LIFE_MS ? { data: now.data as T, awayMs } : null;
}

/** Из игры вышли сами: возвращать в неё не нужно. */
export function dropOpenGame(): void {
  kept = null;
  store(null);
}

/**
 * Запоминает игру, пока она на экране: F5 не должен из неё выкидывать.
 * null — запоминать нечего. При F5 React игру не закрывает, а при выходе из неё закрывает,
 * поэтому выход запись стирает, а обновление страницы нет.
 */
export function useOpenGame(snapshot: () => { place: string; data: unknown } | null): void {
  const latest = useRef(snapshot);
  useEffect(() => {
    latest.current = snapshot;
  });
  useEffect(() => {
    let wrote = false;
    const save = () => {
      const now = latest.current();
      if (now) {
        kept = { ...now, at: Date.now(), tries: 0 };
        store(kept);
        wrote = true;
      } else if (wrote) {
        wrote = false;
        dropOpenGame();
      }
    };
    const id = window.setInterval(save, 1000);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", save);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", save);
      if (wrote) dropOpenGame();
    };
  }, []);
}
