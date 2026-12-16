import type { ReactNode } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { cn } from "@/shared/lib";
import { appIcon } from "../lib/appIcons";
import { appSize } from "../lib/appKinds";
import type { OSWindow } from "../lib/windowModel";

interface WindowFrameProps {
  win: OSWindow;
  focused: boolean;
  onFocus: () => void;
  onDragStart: (e: React.MouseEvent) => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** Колонка значков слева: свободные окна начинаются правее неё. */
const DESKTOP_ICONS_WIDTH = 96;

const CAPTION =
  "flex h-8 w-10 items-center justify-center text-text-secondary transition-colors hover:text-text-primary";

/** Окно в стиле Windows 11: скруглённые углы, значок, кнопки управления справа. */
export function WindowFrame({
  win,
  focused,
  onFocus,
  onDragStart,
  onMinimize,
  onToggleMaximize,
  onClose,
  children,
}: WindowFrameProps) {
  const { Icon, tone } = appIcon(win.id);
  const docked = win.maximized || Boolean(win.snap);
  const style: React.CSSProperties = win.maximized
    ? { left: 0, top: 0, width: "100%", height: "100%" }
    : win.snap
      ? { left: win.snap === "left" ? 0 : "50%", top: 0, width: "50%", height: "100%" }
      : { left: DESKTOP_ICONS_WIDTH + win.x, top: win.y, width: appSize(win.id).width, height: appSize(win.id).height };

  return (
    <div
      role="dialog"
      aria-label={win.title}
      onMouseDown={onFocus}
      style={style}
      className={cn(
        "absolute flex flex-col overflow-hidden border bg-bg-card transition-shadow",
        docked ? "rounded-none" : "rounded-lg",
        focused
          ? "z-20 border-text-primary/15 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.6)]"
          : "z-10 border-text-primary/10 opacity-95 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.45)]"
      )}
    >
      <div
        onMouseDown={onDragStart}
        onDoubleClick={onToggleMaximize}
        className={cn(
          "flex h-8 shrink-0 select-none items-center justify-between pl-3",
          docked ? "cursor-default" : "cursor-move",
          focused ? "bg-bg-elevated" : "bg-bg-card"
        )}
      >
        <span
          className={cn(
            "flex min-w-0 items-center gap-2 text-xs",
            focused ? "text-text-primary" : "text-text-muted"
          )}
        >
          <Icon className={cn("h-3.5 w-3.5 shrink-0", tone)} aria-hidden="true" />
          <span className="truncate">{win.title}</span>
        </span>
        <div className="flex shrink-0" onMouseDown={(e) => e.stopPropagation()}>
          <button type="button" aria-label="Свернуть" onClick={onMinimize} className={cn(CAPTION, "hover:bg-text-primary/10")}>
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={win.maximized ? "Восстановить" : "Развернуть"}
            onClick={onToggleMaximize}
            className={cn(CAPTION, "hover:bg-text-primary/10")}
          >
            {win.maximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
          </button>
          <button
            type="button"
            aria-label="Закрыть"
            onClick={onClose}
            className={cn(CAPTION, "hover:bg-[#c42b1c] hover:text-white")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col text-xs text-text-secondary">
        {children}
      </div>
    </div>
  );
}
