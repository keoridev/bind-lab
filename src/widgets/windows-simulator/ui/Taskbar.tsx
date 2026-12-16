import { ChevronUp, Folder, Search, Settings, Terminal, Volume2, Wifi } from "lucide-react";
import type { KeyboardLayout } from "@/shared/lib";
import { cn } from "@/shared/lib";
import { appIcon } from "../lib/appIcons";
import { isFlyout } from "../lib/appKinds";
import type { OSWindow } from "../lib/windowModel";
import { WinLogo } from "./WinLogo";

interface TaskbarProps {
  windows: OSWindow[];
  activeId: string | null;
  startActive: boolean;
  layout: KeyboardLayout;
  clockText: string;
  dateShort: string;
  onStart: () => void;
  onSearch: () => void;
  onOpen: (app: "explorer" | "settings" | "terminal") => void;
  onActivate: (id: string) => void;
  onShowDesktop: () => void;
}

const ICON_BUTTON =
  "relative flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-text-primary/10";

const PINNED = [
  { id: "explorer", label: "Проводник", Icon: Folder, tone: "text-warning" },
  { id: "settings", label: "Параметры", Icon: Settings, tone: "text-accent-soft" },
  { id: "terminal", label: "Терминал", Icon: Terminal, tone: "text-success" },
] as const;

/** Панель задач Windows 11: значки по центру, трей и часы справа. */
export function Taskbar({
  windows,
  activeId,
  startActive,
  layout,
  clockText,
  dateShort,
  onStart,
  onSearch,
  onOpen,
  onActivate,
  onShowDesktop,
}: TaskbarProps) {
  const pinnedIds = new Set<string>(PINNED.map((p) => p.id));
  const extra = windows.filter((w) => !pinnedIds.has(w.id) && !isFlyout(w.id));

  const indicator = (id: string) => {
    const win = windows.find((w) => w.id === id);
    if (!win) return null;
    const active = id === activeId && !win.minimized;
    return (
      <span
        aria-hidden="true"
        className={cn(
          "absolute bottom-0.5 left-1/2 h-[3px] -translate-x-1/2 rounded-full transition-all",
          active ? "w-4 bg-accent" : "w-1.5 bg-text-muted"
        )}
      />
    );
  };

  return (
    <div className="relative flex h-12 shrink-0 items-center border-t border-text-primary/10 bg-bg-card/85 px-2 backdrop-blur-xl">
      <div className="mx-auto flex items-center gap-0.5">
        <button
          type="button"
          onClick={onStart}
          aria-pressed={startActive}
          title="Пуск (Win)"
          aria-label="Пуск"
          className={cn(
            ICON_BUTTON,
            startActive
              ? "bg-accent text-white shadow-[0_0_0_2px_color-mix(in_oklab,var(--bl-accent)_35%,transparent)] hover:bg-accent"
              : "text-accent"
          )}
        >
          <WinLogo />
        </button>
        <button type="button" onClick={onSearch} title="Поиск (Win + S)" aria-label="Поиск" className={cn(ICON_BUTTON, "text-text-secondary")}>
          <Search className="h-4 w-4" />
        </button>

        {PINNED.map(({ id, label, Icon, tone }) => {
          const win = windows.find((w) => w.id === id);
          return (
            <button
              key={id}
              type="button"
              title={win?.title ?? label}
              aria-label={win?.title ?? label}
              onClick={() => (win ? onActivate(id) : onOpen(id))}
              className={cn(ICON_BUTTON, id === activeId && win && !win.minimized && "bg-text-primary/10")}
            >
              <Icon className={cn("h-4 w-4", tone)} />
              {indicator(id)}
            </button>
          );
        })}

        {extra.map((win) => {
          const { Icon, tone } = appIcon(win.id);
          const active = win.id === activeId && !win.minimized;
          return (
            <button
              key={win.id}
              type="button"
              title={win.title}
              onClick={() => onActivate(win.id)}
              className={cn(
                "relative flex h-9 max-w-[150px] items-center gap-1.5 rounded-md px-2 text-[11px] transition-colors hover:bg-text-primary/10",
                active ? "bg-text-primary/10 text-text-primary" : "text-text-secondary"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", tone)} />
              <span className="truncate">{win.title}</span>
              {indicator(win.id)}
            </button>
          );
        })}
      </div>

      <div className="absolute right-0 top-0 flex h-full items-center">
        <div className="flex items-center gap-2 px-2 text-text-secondary">
          <ChevronUp className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
          <span className="font-mono text-[11px] font-semibold text-text-primary" title="Раскладка">
            {layout === "RU" ? "РУС" : "ENG"}
          </span>
          <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="flex flex-col items-end leading-tight">
            <span className="text-[11px] text-text-primary">{clockText}</span>
            <span className="text-[10px]">{dateShort}</span>
          </span>
        </div>
        <button
          type="button"
          onClick={onShowDesktop}
          title="Свернуть все окна (Win + D)"
          aria-label="Свернуть все окна"
          className="h-full w-2 border-l border-text-primary/10 transition-colors hover:bg-text-primary/15"
        />
      </div>
    </div>
  );
}
