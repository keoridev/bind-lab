import { isFlyout } from "./appKinds";

/** Окно на рабочем столе симулятора. */
export interface OSWindow {
  id: string;
  title: string;
  minimized: boolean;
  maximized: boolean;
  /** Окно прижато к половине экрана (Win + ← / →) */
  snap?: "left" | "right";
  x: number;
  y: number;
  content: string[];
}

export interface SolveExtra {
  locked?: boolean;
}

/** Начальные окна уровня. */
export function buildInitialWindows(levelId: string): {
  windows: OSWindow[];
  active: string | null;
} {
  let windows: OSWindow[];
  let active: string | null;
  switch (levelId) {
    case "win2":
      windows = [
        {
          id: "explorer",
          title: "Проводник",
          minimized: false,
          maximized: false,
          x: 10,
          y: 16,
          content: ["Документы", "Загрузки", "Проекты"],
        },
        {
          id: "notes",
          title: "Заметки",
          minimized: false,
          maximized: false,
          x: 320,
          y: 28,
          content: ["Список задач на неделю"],
        },
      ];
      active = "notes";
      break;
    case "win5":
      windows = [
        {
          id: "notes",
          title: "Заметки",
          minimized: false,
          maximized: false,
          x: 10,
          y: 16,
          content: ["Черновик статьи"],
        },
        {
          id: "explorer",
          title: "Проводник",
          minimized: false,
          maximized: false,
          x: 320,
          y: 28,
          content: ["C:\\Projects\\App"],
        },
      ];
      active = "notes";
      break;
    case "win6":
      windows = [
        {
          id: "frozen",
          title: "Игра (Не отвечает)",
          minimized: false,
          maximized: false,
          x: 30,
          y: 24,
          content: ["Процесс не отвечает..."],
        },
      ];
      active = "frozen";
      break;
    case "win9":
      windows = [
        {
          id: "explorer",
          title: "Проводник",
          minimized: false,
          maximized: false,
          x: 30,
          y: 24,
          content: ["C:\\Users\\Student\\Projects"],
        },
      ];
      active = "explorer";
      break;
    case "win13":
      windows = [
        {
          id: "notes",
          title: "Доклад о планетах",
          minimized: false,
          maximized: false,
          x: 240,
          y: 30,
          content: ["Марс — четвёртая планета от Солнца..."],
        },
        {
          id: "explorer",
          title: "Проводник",
          minimized: false,
          maximized: false,
          x: 20,
          y: 16,
          content: ["Картинки", "mars.jpg", "jupiter.jpg"],
        },
      ];
      active = "explorer";
      break;
    case "win10":
      windows = [
        {
          id: "banner",
          title: "Рекламный баннер",
          minimized: false,
          maximized: false,
          x: 40,
          y: 24,
          content: ["Закройте это окно с клавиатуры или крестиком"],
        },
      ];
      active = "banner";
      break;
    default:
      windows = [];
      active = null;
      break;
  }
  return { windows, active };
}

const isOpen = (windows: OSWindow[], id: string) =>
  windows.some((w) => w.id === id && !w.minimized);

/** Выполнено ли задание уровня при таком состоянии рабочего стола. */
export function isLevelSolved(
  levelId: string,
  windows: OSWindow[],
  activeId: string | null,
  extra: SolveExtra = {}
): boolean {
  switch (levelId) {
    case "win1":
      return isOpen(windows, "explorer");
    case "win2":
      return windows.length > 0 && windows.every((w) => w.minimized || isFlyout(w.id));
    case "win3":
      return isOpen(windows, "settings");
    case "win4":
      return isOpen(windows, "notepad_app");
    case "win5":
      return activeId === "explorer";
    case "win6":
      return isOpen(windows, "taskmgr");
    case "win7":
      return isOpen(windows, "clipboard_hist");
    case "win8":
      return isOpen(windows, "calc");
    case "win9":
      return windows.some((w) => w.id === "explorer" && w.maximized);
    case "win10":
      return !windows.some((w) => w.id === "banner");
    case "win11":
      return isOpen(windows, "snip");
    case "win12":
      return Boolean(extra.locked);
    case "win13":
      return windows.some((w) => w.id === "explorer" && w.snap === "left" && !w.minimized);
    case "win14":
      return isOpen(windows, "emoji_panel");
    default:
      return false;
  }
}

/** Открыть окно (или развернуть уже открытое) и сделать его активным. */
export function openWindow(
  windows: OSWindow[],
  id: string,
  title: string,
  content: string[]
): OSWindow[] {
  if (windows.some((w) => w.id === id)) {
    return windows.map((w) => (w.id === id ? { ...w, minimized: false } : w));
  }
  const offset = windows.length * 28;
  return [
    ...windows,
    { id, title, minimized: false, maximized: false, x: 24 + offset, y: 20 + offset, content },
  ];
}

/** Следующее окно для Alt + Tab среди несвёрнутых. */
export function nextWindowId(windows: OSWindow[], activeId: string | null): string | null {
  const open = windows.filter((w) => !w.minimized);
  if (open.length < 2) return activeId;
  const idx = open.findIndex((w) => w.id === activeId);
  return open[(idx + 1) % open.length].id;
}

/** Первая не-модификаторная клавиша уровня («D» для Win + D) — для подсказки «Alt + D». */
export function targetKeyLabel(keys: readonly { id: string; label: string; isText?: boolean }[]): string | null {
  const modifiers = new Set(["ctrl", "shift", "alt", "meta"]);
  return keys.find((k) => !k.isText && !modifiers.has(k.id))?.label ?? null;
}
