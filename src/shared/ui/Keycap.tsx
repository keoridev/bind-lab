import type { ReactNode } from "react";
import { KEYCAP_LABELS } from "@/shared/config";
import { cn } from "@/shared/lib";

export type KeycapState =
  | "idle"
  | "active"
  | "ready"
  | "success"
  | "error"
  | "muted";
export type KeycapSize = "sm" | "md" | "lg";

interface KeycapProps {
  label: string;
  state?: KeycapState;
  size?: KeycapSize;
  pressed?: boolean;
  masked?: boolean;
  clickable?: boolean;
  onClick?: () => void;
  title?: string;
  icon?: ReactNode;
  className?: string;
}

const SIZE_CLASSES: Record<KeycapSize, string> = {
  sm: "min-w-7 h-7 px-2 text-xs rounded-md",
  md: "min-w-10 h-10 px-3 text-sm rounded-lg",
  lg: "min-w-12 h-10 px-3.5 text-sm rounded-lg",
};

const STATE_CLASSES: Record<KeycapState, string> = {
  idle: "bg-bg-card text-text-primary border-border-strong border-b-[3px] border-b-border-strong shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_2px_0_color-mix(in_oklab,var(--bl-text-primary)_16%,transparent)]",
  active:
    "bg-gradient-to-b from-accent/30 to-accent/15 text-text-primary border-accent border-b-[3px] border-b-accent-hover shadow-[0_1px_0_color-mix(in_oklab,var(--bl-accent)_45%,var(--bl-bg-card)),0_0_14px_color-mix(in_oklab,var(--bl-accent)_28%,transparent)]",
  ready:
    "bg-gradient-to-b from-warning/25 to-warning/10 text-text-primary border-warning border-b-[3px] border-b-warning shadow-[0_3px_0_color-mix(in_oklab,var(--bl-text-primary)_25%,transparent),0_0_16px_color-mix(in_oklab,var(--bl-warning)_32%,transparent)] ring-2 ring-warning/40 animate-pulse",
  success:
    "bg-gradient-to-b from-success/30 to-success/15 text-text-primary border-success border-b-[3px] border-b-success-strong shadow-[0_1px_0_color-mix(in_oklab,var(--bl-success-strong)_55%,var(--bl-bg-card)),0_0_16px_color-mix(in_oklab,var(--bl-success)_28%,transparent)]",
  error:
    "bg-error/20 text-error border-error border-b-[3px] border-b-error",
  muted:
    "bg-bg-elevated text-text-muted border-border-subtle/70 border-b-[2px] border-b-border-subtle opacity-55",
};

export function Keycap({
  label,
  state = "idle",
  size = "md",
  pressed = false,
  masked = false,
  clickable = false,
  onClick,
  title,
  icon,
  className,
}: KeycapProps) {
  const displayLabel = masked ? "?" : (KEYCAP_LABELS[label] ?? label);
  const isDepressed = pressed || state === "active" || state === "success";

  const classes = cn(
    "keycap inline-flex items-center justify-center gap-1.5 border font-mono font-semibold tracking-tight select-none transition-all duration-75",
    SIZE_CLASSES[size],
    STATE_CLASSES[state],
    masked && "border-dashed text-text-muted",
    clickable && "cursor-pointer hover:border-accent",
    isDepressed && "translate-y-[2px]",
    className
  );

  if (clickable && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        aria-label={title}
        className={classes}
        data-keycap-state={state}
      >
        {icon}
        <span>{displayLabel}</span>
      </button>
    );
  }

  return (
    <kbd title={title} className={classes} data-keycap-state={state}>
      {icon}
      <span>{displayLabel}</span>
    </kbd>
  );
}
