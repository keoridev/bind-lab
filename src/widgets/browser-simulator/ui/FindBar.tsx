import { forwardRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/shared/lib";

interface FindBarProps {
  query: string;
  matches: number;
  convertedTo: string | null;
  onChange: (value: string) => void;
  onClose: () => void;
}

/** Плавающая панель «Найти на странице» в правом верхнем углу, как в Chrome. */
export const FindBar = forwardRef<HTMLInputElement, FindBarProps>(function FindBar(
  { query, matches, convertedTo, onChange, onClose },
  ref
) {
  const empty = query.trim() === "";
  return (
    <div className="absolute right-4 top-2 z-20 w-80 overflow-hidden rounded-lg border border-border-subtle bg-bg-card shadow-[0_10px_30px_-8px_rgba(0,0,0,0.45)]">
      <div className="flex items-center gap-2 py-1.5 pl-3 pr-1.5">
        <input
          ref={ref}
          type="text"
          value={query}
          aria-label="Найти на странице"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              onClose();
            }
          }}
          placeholder="Найти на странице"
          className="h-7 min-w-0 flex-1 bg-transparent text-xs text-text-primary outline-none placeholder:text-text-muted"
        />
        <span
          className={cn(
            "shrink-0 font-mono text-[11px]",
            !empty && matches === 0 ? "text-error" : "text-text-muted"
          )}
        >
          {empty ? "" : matches > 0 ? `${matches} совп.` : "нет"}
        </span>
        <span className="h-5 w-px bg-border-subtle" aria-hidden="true" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть поиск (Esc)"
          className="flex h-7 w-7 items-center justify-center rounded-full text-text-secondary hover:bg-text-primary/10"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {convertedTo && (
        <p className="border-t border-border-subtle bg-warning/10 px-3 py-1.5 text-[11px] text-warning">
          Включена русская раскладка — ищу «{convertedTo}». Переключить: Alt + Shift.
        </p>
      )}
    </div>
  );
});
