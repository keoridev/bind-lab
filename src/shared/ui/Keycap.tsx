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
  idle: "bg-bg-card text-text-primary border-border-strong border-b-[3px]",
  active: "bg-accent text-white border-accent border-b-[3px] border-b-accent-hover",
  ready:
    "bg-warning/20 text-text-primary border-warning border-b-[3px] ring-2 ring-warning/50",
  success: "bg-success/20 text-text-primary border-success border-b-[3px]",
  error: "bg-error/20 text-error border-error border-b-[3px]",
  muted: "bg-bg-elevated text-text-muted border-border-subtle border-b-[3px]",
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
