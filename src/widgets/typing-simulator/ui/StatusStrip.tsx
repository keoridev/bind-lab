import type { ReactNode } from "react";
import { cn } from "@/shared/lib";

/** Одна компактная панель для метрик и статусов вместо разбросанных плашек. */
export function StatusStrip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-y-2 rounded-xl border border-border-subtle bg-bg-elevated px-1.5 py-1",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatusItem({
  icon,
  label,
  value,
  tone,
}: {
  icon?: ReactNode;
  label: string;
  value: ReactNode;
  tone?: "success" | "accent" | "muted";
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1 [&:not(:first-child)]:border-l [&:not(:first-child)]:border-border-subtle">
      {icon}
      <div className="leading-tight">
        <div className="text-[10px] uppercase tracking-wide text-text-muted">{label}</div>
        <div
          className={cn(
            "font-mono text-sm font-semibold",
            tone === "success" && "text-success",
            tone === "accent" && "text-accent-soft",
            (!tone || tone === "muted") && "text-text-primary"
          )}
        >
          {value}
        </div>
      </div>
    </div>
  );
}
