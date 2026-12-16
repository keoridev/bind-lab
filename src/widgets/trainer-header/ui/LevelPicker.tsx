import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn } from "@/shared/lib";
import { useDismiss } from "../lib/useDismiss";

interface LevelPickerProps {
  levels: TopicLevel[];
  currentIdx: number;
  completedLevelIds: string[];
  onGo: (index: number) => void;
}

const ARROW_CLASS =
  "inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface-hover text-text-primary transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-35";

/** Компактная навигация: ← «Уровень 1 из 33 ▾» → и точки прогресса. */
export function LevelPicker({
  levels,
  currentIdx,
  completedLevelIds,
  onGo,
}: LevelPickerProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, ref, close);

  useEffect(() => {
    if (open) currentRef.current?.scrollIntoView({ block: "center" });
  }, [open]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={currentIdx <= 0}
        onClick={() => onGo(currentIdx - 1)}
        title="Предыдущий уровень"
        aria-label="Предыдущий уровень"
        className={ARROW_CLASS}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>

      <div ref={ref} className="relative">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-primary px-3 text-xs font-semibold text-text-primary transition-colors hover:border-border-strong"
        >
          Уровень {currentIdx + 1} из {levels.length}
          <ChevronDown className="h-3.5 w-3.5 text-text-secondary" />
        </button>

        {open && (
          <ul
            role="listbox"
            aria-label="Уровни"
            className="absolute left-0 top-9 z-30 max-h-72 w-72 overflow-y-auto rounded-xl border border-border-subtle bg-bg-card p-1.5 shadow-card"
          >
            {levels.map((lvl, idx) => {
              const isCurrent = idx === currentIdx;
              const isDone = completedLevelIds.includes(lvl.id);
              return (
                <li key={lvl.id} role="option" aria-selected={isCurrent}>
                  <button
                    ref={isCurrent ? currentRef : undefined}
                    type="button"
                    onClick={() => {
                      onGo(idx);
                      close();
                    }}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors hover:bg-surface-hover",
                      isCurrent && "bg-accent/15 text-text-primary"
                    )}
                  >
                    <span className="w-6 shrink-0 font-mono text-xs text-text-muted">
                      {idx + 1}
                    </span>
                    <span className="flex-1 truncate">{lvl.title}</span>
                    {isDone && <Check className="h-3.5 w-3.5 shrink-0 text-success" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <button
        type="button"
        disabled={currentIdx >= levels.length - 1}
        onClick={() => onGo(currentIdx + 1)}
        title="Следующий / Пропустить уровень"
        aria-label="Следующий уровень"
        className={ARROW_CLASS}
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      <div className="flex items-center gap-[3px]" aria-hidden="true">
        {levels.map((lvl, idx) => (
          <span
            key={lvl.id}
            className={cn(
              "h-1.5 rounded-full transition-all",
              idx === currentIdx
                ? "w-3 bg-accent"
                : completedLevelIds.includes(lvl.id)
                  ? "w-1.5 bg-success"
                  : "w-1.5 bg-border-strong/60"
            )}
          />
        ))}
      </div>
    </div>
  );
}
