export interface HotkeyTask {
  id: string;
  task: string;
  /** Клавиша по месту на клавиатуре: раскладка не важна. */
  code: string;
  label: string;
}

/** Только то, что браузер разрешает перехватить: окно не закроется и файл не сохранится. */
export const HOTKEYS: readonly HotkeyTask[] = [
  { id: "copy", task: "Скопируй", code: "KeyC", label: "C" },
  { id: "paste", task: "Вставь", code: "KeyV", label: "V" },
  { id: "cut", task: "Вырежи", code: "KeyX", label: "X" },
  { id: "undo", task: "Отмени последнее", code: "KeyZ", label: "Z" },
  { id: "redo", task: "Верни отменённое", code: "KeyY", label: "Y" },
  { id: "all", task: "Выдели всё", code: "KeyA", label: "A" },
  { id: "save", task: "Сохрани", code: "KeyS", label: "S" },
  { id: "find", task: "Найди на странице", code: "KeyF", label: "F" },
  { id: "print", task: "Напечатай на принтере", code: "KeyP", label: "P" },
  { id: "bold", task: "Сделай текст жирным", code: "KeyB", label: "B" },
  { id: "italic", task: "Сделай текст наклонным", code: "KeyI", label: "I" },
  { id: "open", task: "Открой файл", code: "KeyO", label: "O" },
];

interface Press {
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

export const isModifier = (code: string): boolean => /^(Control|Shift|Alt|Meta)|^CapsLock$/.test(code);

export const isHotkey = (task: HotkeyTask, e: Press): boolean =>
  e.code === task.code && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;

/** Задания по кругу. Одно и то же не идёт два раза подряд. */
export function hotkeyAt(order: readonly HotkeyTask[], index: number): HotkeyTask {
  return order[index % order.length];
}
