import { Minus, Plus, Square, X } from "lucide-react";
import { cn } from "@/shared/lib";
import { faviconFor } from "../model/favicon";
import type { BrowserTab } from "../model/startPage";

interface TabStripProps {
  tabs: BrowserTab[];
  activeId: number | null;
  incognito: boolean;
  onSelect: (id: number) => void;
  onClose: (id: number) => void;
  onNewTab: () => void;
}

/** Полоса вкладок в стиле Chrome: активная вкладка сливается с панелью инструментов. */
export function TabStrip({ tabs, activeId, incognito, onSelect, onClose, onNewTab }: TabStripProps) {
  return (
    <div
      className={cn(
        "flex h-11 items-end gap-0.5 pl-2 pr-0",
        incognito ? "bg-[#202124]" : "bg-bg-primary"
      )}
    >
      <div role="tablist" aria-label="Вкладки" className="flex min-w-0 flex-1 items-end gap-0.5 overflow-hidden">
        {tabs.map((tab, idx) => {
          const active = tab.id === activeId;
          const nextActive = tabs[idx + 1]?.id === activeId;
          const { Icon, tone } = faviconFor(tab.url);
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={active}
              tabIndex={0}
              title={tab.title}
              onClick={() => onSelect(tab.id)}
              onAuxClick={(e) => {
                // Средняя кнопка мыши закрывает вкладку, как в настоящем браузере
                if (e.button === 1) onClose(tab.id);
              }}
              className={cn(
                "group relative flex h-9 min-w-[90px] max-w-[210px] flex-1 cursor-default items-center gap-2 rounded-t-lg pl-3 pr-1.5 text-xs transition-colors",
                active
                  ? "bg-bg-elevated text-text-primary shadow-[0_-1px_0_0_var(--bl-border-subtle)]"
                  : "text-text-secondary hover:bg-text-primary/5 hover:text-text-primary"
              )}
            >
              <Icon className={cn("h-3.5 w-3.5 shrink-0", tone)} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{tab.title}</span>
              <button
                type="button"
                aria-label={`Закрыть вкладку ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(tab.id);
                }}
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-text-muted hover:bg-text-primary/15 hover:text-text-primary",
                  !active && "opacity-0 group-hover:opacity-100"
                )}
              >
                <X className="h-3 w-3" />
              </button>
              {!active && !nextActive && idx < tabs.length - 1 && (
                <span aria-hidden="true" className="absolute right-0 top-2.5 h-4 w-px bg-border-subtle" />
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={onNewTab}
          title="Новая вкладка (Ctrl + T)"
          aria-label="Новая вкладка"
          className="mb-1.5 ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-text-primary/10 hover:text-text-primary"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {/* Кнопки окна — для узнаваемости, ничего не делают */}
      <div aria-hidden="true" className="flex h-full shrink-0 items-start text-text-muted">
        <span className="flex h-8 w-11 items-center justify-center"><Minus className="h-3.5 w-3.5" /></span>
        <span className="flex h-8 w-11 items-center justify-center"><Square className="h-3 w-3" /></span>
        <span className="flex h-8 w-11 items-center justify-center"><X className="h-3.5 w-3.5" /></span>
      </div>
    </div>
  );
}
