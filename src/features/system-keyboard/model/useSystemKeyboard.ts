import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  getCaptureStatus,
  isTauri,
  listenCaptureStatus,
  listenSystemKeys,
  setSystemCapture,
  subscribe,
} from "./bridge";
import { fromDomEvent } from "./normalize";
import { isReplayedEvent } from "./replay";
import { useSystemKeyboardStore } from "./store";
import type { CaptureStatus, SystemKeyEvent } from "./types";

interface UseSystemKeyboardOptions {
  /** Вызывается на каждое нажатие и отпускание, откуда бы оно ни пришло. */
  onKey?: (event: SystemKeyEvent) => void;
  /** Отключить подписку, не размонтируя компонент. */
  enabled?: boolean;
}

export interface UseSystemKeyboardResult {
  /** Настольная версия, где системный перехват возможен (Windows). */
  available: boolean;
  status: CaptureStatus;
  pending: boolean;
  /** Системный хук сейчас поставляет события (иначе работают браузерные). */
  systemActive: boolean;
  setEnabled: (enabled: boolean) => Promise<void>;
  toggle: () => Promise<void>;
}

/**
 * Единый источник событий клавиатуры для уровней.
 *
 * - Tauri + включённый перехват: события приходят из Rust (`system-keyboard://key`),
 *   в том числе Win/Alt-сочетания, которые до страницы не доходят.
 * - Иначе (браузер, перехват выключен, не Windows): обычные `keydown`/`keyup` окна,
 *   приведённые к тому же формату.
 *
 * Подписка снимается при размонтировании, в том числе если Tauri ещё не успел
 * вернуть функцию отписки.
 */
export function useSystemKeyboard({
  onKey,
  enabled = true,
}: UseSystemKeyboardOptions = {}): UseSystemKeyboardResult {
  const status = useSystemKeyboardStore((s) => s.status);
  const pending = useSystemKeyboardStore((s) => s.pending);
  const onKeyRef = useRef(onKey);

  useEffect(() => {
    onKeyRef.current = onKey;
  }, [onKey]);

  const systemActive = isTauri() && status.hookActive;

  useEffect(() => {
    if (!enabled) return;
    if (systemActive) {
      return subscribe(() => listenSystemKeys((event) => onKeyRef.current?.(event)));
    }
    const handler = (event: KeyboardEvent) => {
      // Повтор перехваченного нажатия уже пришёл из Rust
      if (isReplayedEvent(event)) return;
      onKeyRef.current?.(fromDomEvent(event));
    };
    window.addEventListener("keydown", handler);
    window.addEventListener("keyup", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keyup", handler);
    };
  }, [enabled, systemActive]);

  const setEnabled = useCallback(async (next: boolean) => {
    if (!isTauri()) return;
    const store = useSystemKeyboardStore.getState();
    store.setPending(true);
    try {
      const result = await setSystemCapture(next);
      if (result) {
        store.setStatus(result);
        if (next && result.lastError) {
          toast.error("Системный перехват не включился", { description: result.lastError });
        }
      }
    } catch (error) {
      toast.error("Системный перехват недоступен", {
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      store.setPending(false);
    }
  }, []);

  const toggle = useCallback(
    () => setEnabled(!useSystemKeyboardStore.getState().status.enabled),
    [setEnabled]
  );

  return {
    available: isTauri() && status.supported,
    status,
    pending,
    systemActive,
    setEnabled,
    toggle,
  };
}

/**
 * Держит статус перехвата в актуальном состоянии. Вызывается один раз в приложении
 * (в `SystemKeyboardBridge`).
 */
export function useCaptureStatusSync(): void {
  useEffect(() => {
    if (!isTauri()) return;
    const { setStatus } = useSystemKeyboardStore.getState();
    getCaptureStatus()
      .then((status) => status && setStatus(status))
      .catch(() => undefined);
    return subscribe(() =>
      listenCaptureStatus((status) => {
        const previous = useSystemKeyboardStore.getState().status;
        setStatus(status);
        if (status.emergencyReleased && previous.enabled && !status.enabled) {
          toast.info("Системный перехват выключен", {
            description: "Esc удерживали секунду, поэтому клавиши снова работают как обычно.",
          });
        }
      })
    );
  }, []);
}
