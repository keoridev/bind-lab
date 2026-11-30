import type { LucideIcon } from "lucide-react";
import { cn } from "@/shared/lib";

export type StatusTone = "neutral" | "accent" | "success" | "error" | "warning";

interface StatusBadgeProps {
  label: string;
  value?: string | number;
  icon?: LucideIcon;
  tone?: StatusTone;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: "bg-[#18181B] border-[#27272A] text-[#A1A1AA]",
  accent: "bg-[#6366F1]/10 border-[#6366F1]/40 text-[#FAFAFA]",
  success: "bg-[#10B981]/10 border-[#10B981]/40 text-[#10B981]",
  error: "bg-[#F43F5E]/10 border-[#F43F5E]/40 text-[#F43F5E]",
  warning: "bg-amber-500/10 border-amber-500/40 text-amber-400",
};

export function StatusBadge({
  label,
  value,
  icon: Icon,
  tone = "neutral",
  className,
}: StatusBadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
        TONE_CLASSES[tone],
        className
      )}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      <span>{label}</span>
      {value !== undefined && (
        <span className="font-mono font-semibold text-[#FAFAFA]">{value}</span>
      )}
    </div>
  );
}

