import type { ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/shared/lib";

const POSITION: Record<string, string> = {
  win_search: "bottom-2 left-1/2 w-[460px] -translate-x-1/2",
  run_dialog: "bottom-2 left-2 w-[340px]",
  clipboard_hist: "bottom-2 right-16 w-[280px]",
  emoji_panel: "bottom-2 right-3 w-[300px]",
  snip: "left-1/2 top-3 w-[360px] -translate-x-1/2",
};

interface FlyoutProps {
  id: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Окно-«шторка» Windows 11: появляется над панелью задач, без кнопок управления окном. */
export function Flyout({ id, title, onClose, children }: FlyoutProps) {
  return (
    <div
      role="dialog"
      aria-label={title}
      onMouseDown={(e) => e.stopPropagation()}
      className={cn(
        "absolute z-30 flex max-h-[85%] flex-col gap-1.5 overflow-auto rounded-xl border border-text-primary/10 bg-bg-card/95 p-3 text-xs text-text-secondary shadow-[0_24px_60px_-10px_rgba(0,0,0,0.65)] backdrop-blur-xl",
        POSITION[id] ?? "bottom-2 left-1/2 w-[320px] -translate-x-1/2"
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-text-primary">{title}</span>
        {id === "snip" && (
          <button type="button" aria-label="Закрыть" onClick={onClose} className="flex h-6 w-6 items-center justify-center rounded hover:bg-text-primary/10">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {children}
    </div>
  );
}
