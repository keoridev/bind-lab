import { Bookmark, History, Minus, Plus, Search, SquarePlus, VenetianMask } from "lucide-react";
import type { ReactNode } from "react";

interface BrowserMenuProps {
  zoom: number;
  onClose: () => void;
  onNewTab: () => void;
  onIncognito: () => void;
  onHistory: () => void;
  onBookmark: () => void;
  onFind: () => void;
  onZoom: (step: number) => void;
}

function Item({ icon, label, shortcut, onClick }: { icon: ReactNode; label: string; shortcut: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-3 py-1.5 text-left text-xs text-text-primary hover:bg-text-primary/10"
    >
      <span className="text-text-secondary">{icon}</span>
      <span className="flex-1">{label}</span>
      <kbd className="font-mono text-[10.5px] text-text-muted">{shortcut}</kbd>
    </button>
  );
}

/** Меню «⋮» как в Chrome: каждое действие подписано своим сочетанием клавиш. */
export function BrowserMenu({ zoom, onClose, onNewTab, onIncognito, onHistory, onBookmark, onFind, onZoom }: BrowserMenuProps) {
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <>
      <button type="button" aria-label="Закрыть меню" tabIndex={-1} onClick={onClose} className="fixed inset-0 z-30 cursor-default" />
      <div
        role="menu"
        className="absolute right-2 top-11 z-40 w-72 overflow-hidden rounded-lg border border-border-subtle bg-bg-card py-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)]"
      >
        <Item icon={<SquarePlus className="h-4 w-4" />} label="Новая вкладка" shortcut="Ctrl + T" onClick={run(onNewTab)} />
        <Item icon={<VenetianMask className="h-4 w-4" />} label="Новое окно инкогнито" shortcut="Ctrl + Shift + N" onClick={run(onIncognito)} />
        <div className="my-1 h-px bg-border-subtle" />
        <Item icon={<History className="h-4 w-4" />} label="История" shortcut="Ctrl + H" onClick={run(onHistory)} />
        <Item icon={<Bookmark className="h-4 w-4" />} label="Добавить в закладки" shortcut="Ctrl + D" onClick={run(onBookmark)} />
        <Item icon={<Search className="h-4 w-4" />} label="Найти на странице" shortcut="Ctrl + F" onClick={run(onFind)} />
        <div className="my-1 h-px bg-border-subtle" />
        <div className="flex items-center gap-3 px-3 py-1 text-xs text-text-primary">
          <span className="flex-1">Масштаб</span>
          <button type="button" aria-label="Уменьшить" onClick={() => onZoom(-10)} className="flex h-7 w-7 items-center justify-center rounded hover:bg-text-primary/10">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center font-mono text-[11px]">{zoom}%</span>
          <button type="button" aria-label="Увеличить" onClick={() => onZoom(10)} className="flex h-7 w-7 items-center justify-center rounded hover:bg-text-primary/10">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </>
  );
}
