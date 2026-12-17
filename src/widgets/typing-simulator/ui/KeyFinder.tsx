import { Search, X } from "lucide-react";
import { cn } from "@/shared/lib";
import {
  KEY_FILTERS,
  lookupKeyEncyclopedia,
  type KeyFilterId,
} from "../model/keyEncyclopedia";
import { KEYBOARD_ROWS, type TypingLayout } from "../model/typingData";

interface KeyFinderProps {
  filter: KeyFilterId;
  onFilterChange: (filter: KeyFilterId) => void;
  query: string;
  onQueryChange: (query: string) => void;
  layout: TypingLayout;
  /** Коды клавиш, подходящих под фильтр и запрос */
  matchingCodes: Set<string>;
  selectedCode: string;
  onPick: (code: string) => void;
}

const ALL_KEYS = KEYBOARD_ROWS.flat();
const MAX_SHOWN = 12;

/** Компактная панель: категории + поиск + список найденных клавиш. */
export function KeyFinder({
  filter,
  onFilterChange,
  query,
  onQueryChange,
  layout,
  matchingCodes,
  selectedCode,
  onPick,
}: KeyFinderProps) {
  const isFiltering = filter !== "all" || query.trim() !== "";
  const matches = ALL_KEYS.filter((k) => matchingCodes.has(k.code));

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-bg-card px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Категории клавиш"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-bg-elevated p-0.5"
        >
          {KEY_FILTERS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => onFilterChange(id)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                filter === id
                  ? "bg-bg-card font-semibold text-text-primary shadow-card"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="relative ml-auto flex min-w-[170px] flex-1 items-center sm:max-w-[260px]">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-text-muted"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Клавиша или сочетание: Ctrl+C"
            aria-label="Поиск клавиши или сочетания"
            className="h-7 w-full rounded-md border border-border-subtle bg-bg-elevated pr-7 pl-7 text-[12px] text-text-primary placeholder:text-text-faint focus:border-accent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange("")}
              aria-label="Очистить поиск"
              className="absolute right-1.5 flex h-4 w-4 cursor-pointer items-center justify-center rounded text-text-muted hover:text-text-primary"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </label>
      </div>

      {isFiltering && (
        <div className="flex flex-wrap items-center gap-1.5" aria-live="polite">
          {matches.length === 0 ? (
            <span className="text-[11px] text-text-muted">
              Ничего не найдено. Попробуй другое слово или категорию.
            </span>
          ) : (
            <>
              {matches.slice(0, MAX_SHOWN).map((key) => {
                const entry = lookupKeyEncyclopedia(key.code, layout);
                const label = layout === "RU" ? key.ru : key.en;
                return (
                  <button
                    key={key.code}
                    type="button"
                    onClick={() => onPick(key.code)}
                    title={entry.title}
                    className={cn(
                      "inline-flex h-6 min-w-6 cursor-pointer items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-semibold transition-colors",
                      selectedCode === key.code
                        ? "border-accent bg-accent text-white"
                        : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary"
                    )}
                  >
                    {label.length === 1 ? label.toUpperCase() : label}
                  </button>
                );
              })}
              {matches.length > MAX_SHOWN && (
                <span className="text-[11px] text-text-muted">
                  и ещё {matches.length - MAX_SHOWN}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
