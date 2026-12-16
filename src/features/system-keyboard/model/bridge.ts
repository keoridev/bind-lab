import {
  parseCaptureStatus,
  parseKeyPayload,
  type CaptureStatus,
  type SystemKeyEvent,
} from "./types";

/** Имена событий и команд — те же, что в `src-tauri/src/system_keyboard.rs`. */
export const KEY_EVENT = "system-keyboard://key";
export const STATUS_EVENT = "system-keyboard://status";

type Unlisten = () => void;

/** Запущены ли мы внутри Tauri. В обычном браузере — `false`. */
export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

// Модули Tauri подгружаются только в настольной версии: веб-сборке они не нужны.
async function invoke<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  const core = await import("@tauri-apps/api/core");
  return core.invoke<T>(command, args);
}

async function listen(event: string, handler: (payload: unknown) => void): Promise<Unlisten> {
  const events = await import("@tauri-apps/api/event");
  return events.listen<unknown>(event, (e) => handler(e.payload));
}

export async function setSystemCapture(enabled: boolean): Promise<CaptureStatus | null> {
  if (!isTauri()) return null;
  return parseCaptureStatus(await invoke<unknown>("set_system_capture", { enabled }));
}

export async function getCaptureStatus(): Promise<CaptureStatus | null> {
  if (!isTauri()) return null;
  return parseCaptureStatus(await invoke<unknown>("get_capture_status"));
}

export function listenSystemKeys(handler: (event: SystemKeyEvent) => void): Promise<Unlisten> {
  return listen(KEY_EVENT, (payload) => {
    const event = parseKeyPayload(payload);
    if (event) handler(event);
  });
}

export function listenCaptureStatus(handler: (status: CaptureStatus) => void): Promise<Unlisten> {
  return listen(STATUS_EVENT, (payload) => {
    const status = parseCaptureStatus(payload);
    if (status) handler(status);
  });
}

/**
 * Подписка на асинхронный `listen` из эффекта React: если компонент размонтировался
 * раньше, чем Tauri вернул функцию отписки, отписываемся сразу по её приходу.
 */
export function subscribe(start: () => Promise<Unlisten>): Unlisten {
  let disposed = false;
  let unlisten: Unlisten | null = null;
  start()
    .then((fn) => {
      if (disposed) fn();
      else unlisten = fn;
    })
    .catch(() => {
      // Нет Tauri или окно закрывается — подписки просто не будет
    });
  return () => {
    disposed = true;
    unlisten?.();
  };
}
