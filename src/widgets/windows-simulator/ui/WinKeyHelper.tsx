import { CheckCircle2, Info, ShieldCheck } from "lucide-react";
import { cn } from "@/shared/lib";
import { WinLogo } from "./WinLogo";

interface WinKeyHelperProps {
  status: string;
  /** Последнее действие выполнено успешно — подсветить строку. */
  done: boolean;
  /** Уровень требует клавишу Win. */
  usesWin: boolean;
  /** Виртуальный Win сейчас «зажат». */
  winHeld: boolean;
  /** Вторая клавиша сочетания: «D» для Win + D. */
  targetKey: string | null;
  /** В настольной версии работает системный перехват — Win приходит как есть. */
  systemCapture: boolean;
  onToggleWin: () => void;
}

/**
 * Полоса над рабочим столом: что произошло и как нажать Win, если браузер его не отдаёт.
 * В браузере Windows забирает Win себе, поэтому даём два понятных способа:
 * виртуальный Win (кнопка) или тот же приём через Alt.
 */
export function WinKeyHelper({
  status,
  done,
  usesWin,
  winHeld,
  targetKey,
  systemCapture,
  onToggleWin,
}: WinKeyHelperProps) {
  const StatusIcon = done ? CheckCircle2 : Info;
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border-subtle bg-bg-card px-3.5 py-2">
      <p
        aria-live="polite"
        className={cn("flex min-w-0 items-center gap-2 text-xs", done ? "text-success" : "text-text-secondary")}
      >
        <StatusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="truncate">
          {winHeld && targetKey ? (
            <>
              Win зажат. Теперь нажмите <kbd className="rounded border border-accent/50 bg-accent/15 px-1.5 font-mono font-semibold text-text-primary">{targetKey}</kbd>
            </>
          ) : (
            status
          )}
        </span>
      </p>

      {usesWin &&
        (systemCapture ? (
          <span className="inline-flex items-center gap-1.5 text-[11px] text-success">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Системный перехват: нажимайте Win как обычно
          </span>
        ) : (
          <div className="flex items-center gap-2 text-[11px] text-text-muted">
            <span className="hidden md:inline">Браузер не отдаёт Win:</span>
            <button
              type="button"
              onClick={onToggleWin}
              aria-pressed={winHeld}
              title="Виртуальная клавиша Win: нажмите, затем вторую клавишу на клавиатуре"
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 font-mono text-xs font-semibold transition-all",
                winHeld
                  ? "border-accent bg-accent text-white shadow-[0_0_0_3px_color-mix(in_oklab,var(--bl-accent)_30%,transparent)]"
                  : "border-border-strong border-b-2 bg-bg-elevated text-text-primary hover:border-accent"
              )}
            >
              <WinLogo className="h-3 w-3" />
              Win
              <span className="font-sans text-[10px] font-medium opacity-80">{winHeld ? "зажат" : "нажать"}</span>
            </button>
            {targetKey && (
              <span>
                или <kbd className="rounded border border-border-subtle bg-bg-elevated px-1.5 py-0.5 font-mono font-semibold text-text-primary">Alt + {targetKey}</kbd>
              </span>
            )}
          </div>
        ))}
    </div>
  );
}
