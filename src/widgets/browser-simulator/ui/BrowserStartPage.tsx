import { Compass, Search } from "lucide-react";
import { cn } from "@/shared/lib";
import {
  QUICK_ACCESS_TILES,
  START_ARTICLES,
  type QuickAccessTile,
} from "../model/startPage";
import { HighlightText } from "./HighlightText";

interface BrowserStartPageProps {
  searchQuery: string;
  highlightQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchSubmit: (query: string) => void;
  onOpenTile: (tile: QuickAccessTile) => void;
}

/** Стартовая страница браузера: поиск, плитки быстрого доступа и статьи. */
export function BrowserStartPage({
  searchQuery,
  highlightQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onOpenTile,
}: BrowserStartPageProps) {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      {/* Центрированный логотип и поиск */}
      <div className="flex flex-col items-center gap-3 pt-1">
        <div className="flex items-center gap-2 text-base font-semibold tracking-tight text-text-primary">
          <Compass className="h-5 w-5 text-accent-soft" aria-hidden="true" />
          <span>BindBrowser · Стартовая</span>
        </div>

        <form
          role="search"
          className="relative w-full max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            const q = searchQuery.trim();
            if (q) onSearchSubmit(q);
          }}
        >
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
          />
          <input
            type="text"
            aria-label="Поиск или адрес"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Поиск в интернете или введите адрес (например, docs.dev)..."
            className="h-9 w-full rounded-xl border border-border-subtle bg-bg-card pl-9 pr-3 text-xs text-text-primary placeholder-text-muted outline-none focus:border-accent"
          />
        </form>
      </div>

      {/* 6 карточек быстрого доступа */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {QUICK_ACCESS_TILES.map((tile) => {
          const TileIcon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onOpenTile(tile)}
              className="flex items-center gap-3 rounded-xl bg-bg-card/90 p-3 text-left transition-colors hover:bg-surface-hover"
            >
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  tile.badgeClass
                )}
              >
                <TileIcon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-text-primary">
                  {tile.title}
                </div>
                <div className="truncate font-mono text-[10.5px] text-text-muted">
                  {tile.domain}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 3 мини-карточки заметок/статей */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {START_ARTICLES.map((art) => (
          <div key={art.title} className="rounded-xl bg-bg-elevated/90 p-3">
            <span className="rounded bg-border-subtle px-1.5 py-0.5 text-[10px] font-medium text-text-secondary">
              {art.tag}
            </span>
            <div className="mt-1.5 text-xs font-semibold text-text-primary">
              <HighlightText text={art.title} query={highlightQuery} />
            </div>
            <p className="mt-1 text-[11px] leading-snug text-text-secondary">
              <HighlightText text={art.text} query={highlightQuery} />
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
