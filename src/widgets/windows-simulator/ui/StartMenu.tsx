import { useEffect, useRef, useState } from "react";
import { Power, Search, User } from "lucide-react";
import { cn } from "@/shared/lib";
import { PINNED_APPS, RECOMMENDED, type LaunchApp } from "../lib/apps";
import { searchApps } from "../lib/searchApps";
import { appIcon } from "../lib/appIcons";

interface StartMenuProps {
  onLaunch: (app: { id: string; title: string; content: string[] }) => void;
  onClose: () => void;
}

/** Меню «Пуск» Windows 11: поиск, закреплённые, рекомендуемые, профиль и питание. */
export function StartMenu({ onLaunch, onClose }: StartMenuProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = query.trim() ? searchApps(query) : [];

  return (
    <div
      role="dialog"
      aria-label="Пуск"
      onMouseDown={(e) => e.stopPropagation()}
      className="absolute bottom-2 left-1/2 z-30 flex h-[400px] w-[420px] max-w-[calc(100%-1rem)] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-text-primary/10 bg-bg-card/95 shadow-[0_24px_60px_-10px_rgba(0,0,0,0.65)] backdrop-blur-xl"
    >
      <div className="p-3 pb-1">
        <label className="flex h-9 items-center gap-2 rounded-full border border-border-subtle bg-bg-primary px-3.5 text-xs focus-within:border-accent">
          <Search className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            aria-label="Поиск программ"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                onClose();
              }
              if (e.key === "Enter" && results[0]) {
                e.preventDefault();
                onLaunch(results[0]);
              }
            }}
            placeholder="Введите здесь для поиска"
            className="min-w-0 flex-1 bg-transparent text-text-primary outline-none placeholder:text-text-muted"
          />
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-auto px-4 pb-2">
        {results.length > 0 ? (
          <>
            <p className="pb-1 pt-2 text-[11px] font-semibold text-text-primary">Лучшее совпадение</p>
            {results.map((app, idx) => {
              const { Icon, tone } = appIcon(app.id);
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onLaunch(app)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs text-text-primary hover:bg-text-primary/10",
                    idx === 0 && "bg-accent/15"
                  )}
                >
                  <Icon className={cn("h-4 w-4", tone)} aria-hidden="true" />
                  {app.title}
                </button>
              );
            })}
          </>
        ) : (
          <>
            <p className="pb-1.5 pt-2 text-[11px] font-semibold text-text-primary">Закреплено</p>
            <div className="grid grid-cols-3 gap-1">
              {PINNED_APPS.map((app: LaunchApp) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onLaunch(app)}
                  className="flex flex-col items-center gap-1 rounded-md px-1 py-2 text-[11px] text-text-primary hover:bg-text-primary/10"
                >
                  <app.Icon className={cn("h-6 w-6", app.tone)} aria-hidden="true" />
                  {app.title}
                </button>
              ))}
            </div>
            <p className="pb-1 pt-3 text-[11px] font-semibold text-text-primary">Рекомендуем</p>
            {RECOMMENDED.map(({ title, meta, Icon }) => (
              <div key={title} className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-xs hover:bg-text-primary/10">
                <Icon className="h-4 w-4 text-sky-300" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-text-primary">{title}</span>
                <span className="text-[10.5px] text-text-muted">{meta}</span>
              </div>
            ))}
          </>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border-subtle bg-bg-elevated/70 px-4 py-2 text-xs">
        <span className="flex items-center gap-2 text-text-primary">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white">
            <User className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          Student
        </span>
        <span title="Завершение работы (в тренажёре не работает)" className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary hover:bg-text-primary/10">
          <Power className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </div>
  );
}
