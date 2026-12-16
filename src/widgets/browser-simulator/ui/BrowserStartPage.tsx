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

/** Стартовая страница в духе Chrome: логотип, поиск-«пилюля», ярлыки сайтов и статьи. */
export function BrowserStartPage({
  searchQuery,
  highlightQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onOpenTile,
}: BrowserStartPageProps) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-6 py-7">
      <div className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight text-text-primary">
        <Compass className="h-8 w-8 text-accent" aria-hidden="true" />
        BindBrowser
      </div>

      <form
        role="search"
        className="relative w-full max-w-lg"
        onSubmit={(e) => {
          e.preventDefault();
          const q = searchQuery.trim();
          if (q) onSearchSubmit(q);
        }}
      >
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
        />
        <input
          type="text"
          aria-label="Поиск или адрес"
          value={searchQuery}
          onChange={(e) => onSearchQueryChange(e.target.value)}
          placeholder="Найдите в интернете или введите адрес (например, docs.dev)"
          className="h-11 w-full rounded-full border border-border-subtle bg-bg-elevated pl-11 pr-4 text-sm text-text-primary shadow-sm outline-none placeholder:text-text-muted focus:border-accent focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--bl-accent)_20%,transparent)]"
        />
      </form>

      <div className="grid w-full max-w-lg grid-cols-3 gap-1 sm:grid-cols-6">
        {QUICK_ACCESS_TILES.map((tile) => {
          const TileIcon = tile.icon;
          return (
            <button
              key={tile.id}
              type="button"
              onClick={() => onOpenTile(tile)}
              title={tile.title}
              className="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 transition-colors hover:bg-text-primary/5"
            >
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-full border", tile.badgeClass)}>
                <TileIcon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="w-full truncate text-center text-[11px] text-text-primary">{tile.title}</span>
            </button>
          );
        })}
      </div>

      <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3">
        {START_ARTICLES.map((art) => (
          <div key={art.title} className="rounded-xl border border-border-subtle bg-bg-elevated p-3">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-accent">{art.tag}</span>
            <div className="mt-1 text-xs font-semibold text-text-primary">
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
