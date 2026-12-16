/**
 * Вид приложения по id окна. Окна из поиска и меню «Пуск» (search_*, start_*) имеют
 * свои id, чтобы не засчитывать уровни про Win + E, Win + R и т. д.
 */
export type AppKind =
  | "explorer"
  | "settings"
  | "terminal"
  | "notepad"
  | "calc"
  | "paint"
  | "taskmgr"
  | "generic";

export function appKind(id: string): AppKind {
  const base = id.replace(/^(search_|start_)/, "");
  switch (base) {
    case "explorer":
      return "explorer";
    case "settings":
      return "settings";
    case "terminal":
      return "terminal";
    case "notes":
    case "notepad":
    case "notepad_app":
      return "notepad";
    case "calc":
      return "calc";
    case "paint":
      return "paint";
    case "taskmgr":
      return "taskmgr";
    default:
      return "generic";
  }
}

/** Окна-«шторки»: поиск, «Выполнить», буфер, эмодзи, ножницы. Не в панели задач, закрываются по Esc и клику мимо. */
export const FLYOUT_IDS: ReadonlySet<string> = new Set([
  "win_search",
  "run_dialog",
  "clipboard_hist",
  "emoji_panel",
  "snip",
]);

export const isFlyout = (id: string) => FLYOUT_IDS.has(id);

/** Размер окна по умолчанию, пиксели. */
export function appSize(id: string): { width: number; height: number } {
  switch (appKind(id)) {
    case "explorer":
      return { width: 520, height: 290 };
    case "settings":
      return { width: 540, height: 300 };
    case "terminal":
      return { width: 440, height: 220 };
    case "notepad":
      return { width: 380, height: 220 };
    case "calc":
      return { width: 250, height: 320 };
    case "paint":
      return { width: 460, height: 280 };
    case "taskmgr":
      return { width: 500, height: 280 };
    default:
      return { width: 320, height: 160 };
  }
}
