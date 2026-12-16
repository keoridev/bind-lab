import { ShieldCheck, ShieldOff } from "lucide-react";
import { cn } from "@/shared/lib";
import { describeCapture, type CaptureTone } from "../model/describe";
import { useSystemKeyboard } from "../model/useSystemKeyboard";

const DOT: Record<CaptureTone, string> = {
  off: "bg-text-muted",
  active: "bg-success shadow-[0_0_0_3px] shadow-success/25",
  waiting: "bg-warning",
  error: "bg-error",
};

/**
 * Переключатель «Системный перехват: ВКЛ/ВЫКЛ» с индикатором состояния хука и фокуса.
 * Показывается только в настольной версии; в браузере ничего не рисует.
 */
export function SystemCaptureToggle({ className }: { className?: string }) {
  // Подписка на клавиши здесь не нужна — только статус и переключение
  const { available, status, pending, toggle } = useSystemKeyboard({ enabled: false });
  if (!available) return null;

  const info = describeCapture(status);
  const Icon = status.enabled ? ShieldCheck : ShieldOff;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={status.enabled}
      aria-label={`Системный перехват: ${info.switchLabel}. ${info.label}`}
      title={info.hint}
      disabled={pending}
      onClick={() => void toggle()}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-lg border px-2 text-xs transition-colors disabled:opacity-60",
        status.enabled
          ? "border-success/50 bg-success/10 text-text-primary hover:border-success"
          : "border-border-subtle bg-bg-primary text-text-secondary hover:border-border-strong",
        className
      )}
    >
      <Icon className={cn("h-3.5 w-3.5", status.enabled ? "text-success" : "text-text-muted")} />
      <span className="hidden sm:inline">Системный перехват:</span>
      <strong className={cn("font-mono font-semibold", status.enabled ? "text-success" : "text-text-secondary")}>
        {info.switchLabel}
      </strong>
      <span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[info.tone])} aria-hidden="true" />
      <span className="hidden text-[11px] text-text-muted md:inline">{info.label}</span>
    </button>
  );
}
