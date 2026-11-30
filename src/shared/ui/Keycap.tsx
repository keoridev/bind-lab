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
  idle: "bg-gradient-to-b from-[#222228] to-[#18181B] text-[#FAFAFA] border-[#323238] border-b-[3px] border-b-[#27272A] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_3px_0_#0D0D10]",
  active:
    "bg-gradient-to-b from-[#6366F1]/30 to-[#6366F1]/15 text-[#FAFAFA] border-[#6366F1] border-b-[3px] border-b-[#4338CA] shadow-[0_1px_0_#1E1B4B,0_0_14px_rgba(99,102,241,0.28)]",
  ready:
    "bg-gradient-to-b from-amber-500/25 to-amber-500/10 text-[#FAFAFA] border-amber-400 border-b-[3px] border-b-amber-600 shadow-[0_3px_0_#0D0D10,0_0_16px_rgba(251,191,36,0.32)] ring-2 ring-amber-400/40 animate-pulse",
  success:
    "bg-gradient-to-b from-[#10B981]/30 to-[#10B981]/15 text-[#FAFAFA] border-[#10B981] border-b-[3px] border-b-[#059669] shadow-[0_1px_0_#064E3B,0_0_16px_rgba(16,185,129,0.28)]",
  error:
    "bg-[#F43F5E]/20 text-[#F43F5E] border-[#F43F5E] border-b-[3px] border-b-[#E11D48]",
  muted:
    "bg-[#111114] text-[#71717A] border-[#27272A]/70 border-b-[2px] border-b-[#27272A] opacity-55",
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
    masked && "border-dashed text-[#71717A]",
    clickable && "cursor-pointer hover:border-[#6366F1]",
    isDepressed && "translate-y-[2px]",
    className
  );

  if (clickable && onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className={classes}
      >
        {icon}
        <span>{displayLabel}</span>
      </button>
    );
  }

  return (
    <kbd title={title} className={classes}>
      {icon}
      <span>{displayLabel}</span>
    </kbd>
  );
}
