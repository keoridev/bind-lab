import { CheckCircle2, Info, ShieldCheck } from "lucide-react";
import { cn } from "@/shared/lib";
import type { ReservedCombo } from "../model/browserModel";

interface BrowserKeyHelperProps {
  status: string;
  done: boolean;
  /** Сочетание уровня, которое настоящий браузер забирает себе. */
  reserved: ReservedCombo | null;
  ctrlHeld: boolean;
  systemCapture: boolean;
  onToggleCtrl: () => void;
}

/**
 * Полоса над окном браузера: что произошло и как нажать сочетание, которое
 * настоящий браузер не отдаёт странице (Ctrl + T, Ctrl + W, Ctrl + Tab…).
 */
export function BrowserKeyHelper({
  status,
  done,
  reserved,
  ctrlHeld,
  systemCapture,
  onToggleCtrl,
}: BrowserKeyHelperProps) {
  const StatusIcon = done ? CheckCircle2 : Info;
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border-subtle bg-bg-card px-3.5 py-2">
      <p
        aria-live="polite"
        className={cn("flex min-w-0 items-center gap-2 text-xs", done ? "text-success" : "text-text-secondary")}
      >
        <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">
          {ctrlHeld && reserved ? `Ctrl зажат. Теперь нажмите ${reserved.combo.replace(/^Ctrl \+ /, "")}` : status}
        </span>
      </p>

      {reserved &&
        (systemCapture ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-success">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Системный перехват: {reserved.combo} работает как обычно
          </span>
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-text-muted">
            <span className="hidden md:inline">Браузер забирает {reserved.combo} себе:</span>
            <button
              type="button"
              onClick={onToggleCtrl}
              aria-pressed={ctrlHeld}
              title="Виртуальный Ctrl: нажмите, затем остальные клавиши на клавиатуре"
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 font-mono text-xs font-semibold transition-all",
                ctrlHeld
                  ? "border-accent bg-accent text-white shadow-[0_0_0_3px_color-mix(in_oklab,var(--bl-accent)_30%,transparent)]"
                  : "border-border-strong border-b-2 bg-bg-elevated text-text-primary hover:border-accent"
              )}
            >
              Ctrl
              <span className="font-sans text-[10px] font-medium opacity-80">{ctrlHeld ? "зажат" : "нажать"}</span>
            </button>
            <span>
              или{" "}
              <kbd className="rounded border border-border-subtle bg-bg-elevated px-1.5 py-0.5 font-mono font-semibold text-text-primary">
                {reserved.alternative}
              </kbd>
            </span>
          </div>
        ))}
    </div>
  );
}
