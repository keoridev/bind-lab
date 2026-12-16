import {
  Activity,
  AppWindow,
  Bell,
  Calculator,
  ClipboardList,
  FileText,
  Folder,
  Gamepad2,
  Paintbrush,
  Play,
  Scissors,
  Search,
  Settings,
  Smile,
  StickyNote,
  Terminal,
  type LucideIcon,
} from "lucide-react";

export interface AppIcon {
  Icon: LucideIcon;
  /** Цвет значка (класс Tailwind). */
  tone: string;
}

const ICONS: Record<string, AppIcon> = {
  explorer: { Icon: Folder, tone: "text-warning" },
  search_explorer: { Icon: Folder, tone: "text-warning" },
  settings: { Icon: Settings, tone: "text-accent-soft" },
  search_settings: { Icon: Settings, tone: "text-accent-soft" },
  terminal: { Icon: Terminal, tone: "text-success" },
  notes: { Icon: StickyNote, tone: "text-warning" },
  notepad_app: { Icon: FileText, tone: "text-accent-soft" },
  search_notepad: { Icon: FileText, tone: "text-accent-soft" },
  taskmgr: { Icon: Activity, tone: "text-success" },
  clipboard_hist: { Icon: ClipboardList, tone: "text-accent-soft" },
  calc: { Icon: Calculator, tone: "text-text-primary" },
  paint: { Icon: Paintbrush, tone: "text-error" },
  start_calc: { Icon: Calculator, tone: "text-text-primary" },
  snip: { Icon: Scissors, tone: "text-error" },
  emoji_panel: { Icon: Smile, tone: "text-warning" },
  win_search: { Icon: Search, tone: "text-text-primary" },
  run_dialog: { Icon: Play, tone: "text-accent-soft" },
  banner: { Icon: Bell, tone: "text-error" },
  frozen: { Icon: Gamepad2, tone: "text-error" },
};

export function appIcon(id: string): AppIcon {
  return ICONS[id] ?? { Icon: AppWindow, tone: "text-text-secondary" };
}
