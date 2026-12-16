import { useCallback } from "react";
import { Power } from "lucide-react";
import { cn } from "@/shared/lib";
import { isTauri } from "../model/bridge";
import { describeCapture, EMERGENCY_HINT } from "../model/describe";
import { formatCombo } from "../model/normalize";
import { replayIntoPage } from "../model/replay";
import { useSystemKeyboardStore } from "../model/store";
import type { SystemKeyEvent } from "../model/types";
import { useCaptureStatusSync, useSystemKeyboard } from "../model/useSystemKeyboard";

/**
 * Подключается один раз в корне приложения:
 * 1) держит статус перехвата в актуальном состоянии;
 * 2) повторяет перехваченные Windows нажатия в странице, чтобы существующие тренажёры
 *    получали Win + E, Alt + Tab, Alt + F4 как обычные `keydown`;
 * 3) пока режим включён, показывает плашку с кнопкой выхода мышью.
 */
export function SystemKeyboardBridge() {
  useCaptureStatusSync();
  const setLastEvent = useSystemKeyboardStore((s) => s.setLastEvent);

  const handleKey = useCallback(
    (event: SystemKeyEvent) => {
      if (event.source !== "system") return;
      replayIntoPage(event);
      // В индикаторе — последнее нажатие, а не отпускание
      if (event.type === "keydown") setLastEvent(event);
    },
    [setLastEvent]
  );

  const { available, status, pending, setEnabled } = useSystemKeyboard({
    onKey: handleKey,
    enabled: isTauri(),
  });
  if (!available || !status.enabled) return null;
  return <CaptureBar focused={status.focused} pending={pending} onDisable={() => void setEnabled(false)} />;
}

function CaptureBar({
  focused,
  pending,
  onDisable,
}: {
  focused: boolean;
  pending: boolean;
  onDisable: () => void;
}) {
  const status = useSystemKeyboardStore((s) => s.status);
  const lastEvent = useSystemKeyboardStore((s) => s.lastEvent);
  const info = describeCapture(status);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 right-3 z-50 flex max-w-[calc(100vw-1.5rem)] items-center gap-3 rounded-xl border border-border-subtle bg-bg-card py-2 pl-3 pr-2 text-xs shadow-card"
    >
      <span
        className={cn("h-2.5 w-2.5 shrink-0 rounded-full", focused ? "bg-success" : "bg-warning")}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="font-semibold text-text-primary">
          Системный перехват · {info.label.toLowerCase()}
        </p>
        <p className="text-[11px] text-text-muted">
          {lastEvent ? (
            <>
              Последнее: <span className="font-mono text-text-secondary">{formatCombo(lastEvent)}</span>
              {lastEvent.prevented ? " · перехвачено" : " · передано окну"}
              {" · "}
            </>
          ) : null}
          {EMERGENCY_HINT}
        </p>
      </div>
      <button
        type="button"
        onClick={onDisable}
        disabled={pending}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-error/90 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-error disabled:opacity-60"
      >
        <Power className="h-3.5 w-3.5" aria-hidden="true" />
        Выключить
      </button>
    </div>
  );
}
