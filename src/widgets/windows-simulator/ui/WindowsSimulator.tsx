import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Folder,
  Globe,
  LayoutGrid,
  Minus,
  Settings,
  Square,
  Terminal,
  Trash2,
  Volume2,
  Wifi,
  X,
  BookOpen,
  Calculator,
  Heart,
  Laugh,
  Lock,
  Palette,
  PartyPopper,
  Pencil,
  Smile,
  Star,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import type { VirtualModifiers } from "@/entities/session";
import {
  cn,
  detectLayoutFromChar,
  matchesIgnoringLayout,
  type KeyboardLayout,
} from "@/shared/lib";
import { getCurrentClock, getCurrentDateRu } from "../lib/clock";
import { isUnlockKey } from "../lib/lock";
import { searchApps } from "../lib/searchApps";

/** Значки панели эмодзи (вместо настоящих эмодзи — иконки) */
const EMOJI_PANEL_ICONS = [
  { Icon: Smile, label: "Улыбка" },
  { Icon: Laugh, label: "Смех" },
  { Icon: Heart, label: "Сердце" },
  { Icon: ThumbsUp, label: "Класс" },
  { Icon: Star, label: "Звезда" },
  { Icon: PartyPopper, label: "Праздник" },
  { Icon: BookOpen, label: "Книга" },
  { Icon: Pencil, label: "Карандаш" },
  { Icon: Calculator, label: "Калькулятор" },
  { Icon: Palette, label: "Рисование" },
  { Icon: Trophy, label: "Кубок" },
  { Icon: Lock, label: "Замок" },
];

/** Клавиши симуляции Win, которые браузер иначе обработал бы сам (Alt + ← — «Назад»). */
const WIN_SIM_CODES = new Set(["ArrowLeft", "ArrowRight", "Period", "KeyL"]);

interface OSWindow {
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

interface WindowsSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  virtualModifiers: VirtualModifiers;
  onToggleWinSticky: () => void;
  onStartTimer: () => void;
  onSolved: () => void;
  onMistake: (reason: string) => void;
  onContextMenuBlocked: (e: React.MouseEvent) => void;
}


export function WindowsSimulator({
  level,
  isSolved,
  virtualModifiers,
  onToggleWinSticky,
  onStartTimer,
  onSolved,
  onMistake,
  onContextMenuBlocked,
}: WindowsSimulatorProps) {
  const [windows, setWindows] = useState<OSWindow[]>([]);
  const [activeWinId, setActiveWinId] = useState<string | null>(null);
  const [runCommand, setRunCommand] = useState("");
  const [statusLine, setStatusLine] = useState("Рабочий стол активен");
  const [clockText, setClockText] = useState(getCurrentClock);
  const [dateText] = useState(getCurrentDateRu);
  const [desktopLayout, setDesktopLayout] = useState<KeyboardLayout>("RU");
  const [locked, setLocked] = useState(false);
  const runInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingMetaHintRef = useRef(false);

  const dragRef = useRef<{
    winId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const winStickyActive = virtualModifiers.meta;

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(getCurrentClock());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  // Перетаскивание окон за шапку
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === drag.winId
            ? {
                ...w,
                x: Math.max(0, drag.origX + dx),
                y: Math.max(0, drag.origY + dy),
              }
            : w
        )
      );
    };
    const handleMouseUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const checkSolved = useCallback(
    (
      nextWindows: OSWindow[],
      nextActiveId: string | null,
      extra?: { locked?: boolean }
    ) => {
      if (isSolved) return;
      let passed = false;

      switch (level.id) {
        case "win1":
          passed = nextWindows.some((w) => w.id === "explorer" && !w.minimized);
          break;
        case "win2":
          passed =
            nextWindows.length > 0 && nextWindows.every((w) => w.minimized);
          break;
        case "win3":
          passed = nextWindows.some((w) => w.id === "settings" && !w.minimized);
          break;
        case "win4":
          passed = nextWindows.some(
            (w) => w.id === "notepad_app" && !w.minimized
          );
          break;
        case "win5":
          passed = nextActiveId === "explorer";
          break;
        case "win6":
          passed = nextWindows.some((w) => w.id === "taskmgr" && !w.minimized);
          break;
        case "win7":
          passed = nextWindows.some(
            (w) => w.id === "clipboard_hist" && !w.minimized
          );
          break;
        case "win8":
          passed = nextWindows.some((w) => w.id === "calc" && !w.minimized);
          break;
        case "win9":
          passed = nextWindows.some(
            (w) => w.id === "explorer" && w.maximized
          );
          break;
        case "win10":
          passed = !nextWindows.some((w) => w.id === "banner");
          break;
        case "win11":
          passed = nextWindows.some((w) => w.id === "snip" && !w.minimized);
          break;
        case "win12":
          passed = Boolean(extra?.locked);
          break;
        case "win13":
          passed = nextWindows.some(
            (w) => w.id === "explorer" && w.snap === "left" && !w.minimized
          );
          break;
        case "win14":
          passed = nextWindows.some(
            (w) => w.id === "emoji_panel" && !w.minimized
          );
          break;
      }

      if (passed) onSolved();
    },
    [isSolved, level.id, onSolved]
  );

  // Начальное состояние окон для каждого уровня Windows
  useEffect(() => {
    setRunCommand("");
    setSearchQuery("");
    setLocked(false);
    setStatusLine("Рабочий стол активен");
    pendingMetaHintRef.current = false;

    switch (level.id) {
      case "win2":
        setWindows([
          {
            id: "explorer",
            title: "Проводник",
            minimized: false,
            maximized: false,
            x: 100,
            y: 16,
            content: ["Документы", "Загрузки", "Проекты"],
          },
          {
            id: "notes",
            title: "Заметки",
            minimized: false,
            maximized: false,
            x: 410,
            y: 28,
            content: ["Список задач на неделю"],
          },
        ]);
        setActiveWinId("notes");
        break;
      case "win5":
        setWindows([
          {
            id: "notes",
            title: "Заметки",
            minimized: false,
            maximized: false,
            x: 100,
            y: 16,
            content: ["Черновик статьи"],
          },
          {
            id: "explorer",
            title: "Проводник",
            minimized: false,
            maximized: false,
            x: 410,
            y: 28,
            content: ["C:\\Projects\\App"],
          },
        ]);
        setActiveWinId("notes");
        break;
      case "win6":
        setWindows([
          {
            id: "frozen",
            title: "Игра (Не отвечает)",
            minimized: false,
            maximized: false,
            x: 120,
            y: 24,
            content: ["Процесс не отвечает..."],
          },
        ]);
        setActiveWinId("frozen");
        break;
      case "win9":
        setWindows([
          {
            id: "explorer",
            title: "Проводник",
            minimized: false,
            maximized: false,
            x: 120,
            y: 24,
            content: ["C:\\Users\\Student\\Projects"],
          },
        ]);
        setActiveWinId("explorer");
        break;
      case "win13":
        setWindows([
          {
            id: "notes",
            title: "Доклад о планетах",
            minimized: false,
            maximized: false,
            x: 330,
            y: 30,
            content: ["Марс — четвёртая планета от Солнца..."],
          },
          {
            id: "explorer",
            title: "Проводник",
            minimized: false,
            maximized: false,
            x: 110,
            y: 16,
            content: ["Картинки", "mars.jpg", "jupiter.jpg"],
          },
        ]);
        setActiveWinId("explorer");
        break;
      case "win10":
        setWindows([
          {
            id: "banner",
            title: "Рекламный баннер",
            minimized: false,
            maximized: false,
            x: 130,
            y: 24,
            content: ["Закройте это окно с клавиатуры или крестиком"],
          },
        ]);
        setActiveWinId("banner");
        break;
      default:
        setWindows([]);
        setActiveWinId(null);
        break;
    }
  }, [level.id]);

  const openOSWindow = useCallback(
    (id: string, title: string, content: string[]) => {
      setWindows((prev) => {
        const exists = prev.find((w) => w.id === id);
        const offset = prev.length * 28;
        const next = exists
          ? prev.map((w) => (w.id === id ? { ...w, minimized: false } : w))
          : [
              ...prev,
              {
                id,
                title,
                minimized: false,
                maximized: false,
                x: 108 + offset,
                y: 16 + offset,
                content,
              },
            ];
        setActiveWinId(id);
        setStatusLine(`Открыто окно: ${title}`);
        checkSolved(next, id);
        return next;
      });
    },
    [checkSolved]
  );

  const minimizeAllWindows = useCallback(() => {
    onStartTimer();
    setWindows((prev) => {
      const next = prev.map((w) => ({ ...w, minimized: true }));
      setStatusLine("Все окна свернуты (Win + D)");
      checkSolved(next, activeWinId);
      return next;
    });
  }, [activeWinId, checkSolved, onStartTimer]);

  // Глобальный перехват горячих клавиш Windows (физические + виртуальные модификаторы)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 && /[а-яА-ЯёЁa-zA-Z]/.test(e.key)) {
        setDesktopLayout((prev) => detectLayoutFromChar(e.key, prev));
      }
      if (locked) {
        e.preventDefault();
        if (!isUnlockKey(e)) return;
        setLocked(false);
        setStatusLine("С возвращением! Компьютер разблокирован");
        return;
      }
      const ctrl = e.ctrlKey || virtualModifiers.ctrl;
      const shift = e.shiftKey || virtualModifiers.shift;
      const alt = e.altKey || virtualModifiers.alt;
      const meta = e.metaKey || virtualModifiers.meta;
      const winPressed = meta || alt;

      if (winPressed && WIN_SIM_CODES.has(e.code)) e.preventDefault();
      if (isSolved) return;

      if (e.code === "MetaLeft" || e.code === "MetaRight") {
        pendingMetaHintRef.current = true;
      }

      if (winPressed && e.code === "KeyE") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("explorer", "Проводник", [
          "Документы",
          "Загрузки",
          "Проекты",
        ]);
        return;
      }

      if (winPressed && e.code === "KeyD") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        minimizeAllWindows();
        return;
      }

      if (winPressed && e.code === "KeyI") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("settings", "Параметры Windows", [
          "Система и экран",
          "Язык и клавиатура",
          "Сеть и интернет",
        ]);
        return;
      }

      if (winPressed && e.code === "KeyR") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("run_dialog", "Выполнить", []);
        requestAnimationFrame(() => runInputRef.current?.focus());
        return;
      }

      if (winPressed && e.code === "KeyV") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("clipboard_hist", "История буфера обмена", [
          "1. SYS-8492-ALPHA",
          "2. https://docs.dev",
          "3. Привет World",
        ]);
        return;
      }

      if (winPressed && shift && e.code === "KeyS") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("snip", "Ножницы — снимок экрана", [
          "Выделите рамкой нужную часть экрана",
          "Снимок уже в буфере: вставьте его в документ через Ctrl + V",
        ]);
        return;
      }

      if (winPressed && e.code === "KeyL") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        setLocked(true);
        setStatusLine("Компьютер заблокирован (Win + L)");
        checkSolved(windows, activeWinId, { locked: true });
        return;
      }

      if (winPressed && (e.code === "ArrowLeft" || e.code === "ArrowRight")) {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        if (!activeWinId) return;
        const side = e.code === "ArrowLeft" ? "left" : "right";
        setWindows((prev) => {
          const next = prev.map((w) =>
            w.id === activeWinId
              ? { ...w, maximized: false, minimized: false, snap: side as OSWindow["snap"] }
              : w
          );
          checkSolved(next, activeWinId);
          return next;
        });
        setStatusLine(
          side === "left" ? "Окно прижато к левой половине экрана" : "Окно прижато к правой половине экрана"
        );
        return;
      }

      if (winPressed && e.code === "Period") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("emoji_panel", "Эмодзи", []);
        return;
      }

      if (winPressed && e.code === "KeyS") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        setSearchQuery("");
        openOSWindow("win_search", "Поиск Windows", []);
        requestAnimationFrame(() => searchInputRef.current?.focus());
        return;
      }

      if (winPressed && e.code === "ArrowUp") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        setWindows((prev) => {
          const next = prev.map((w) =>
            w.id === activeWinId ? { ...w, maximized: true } : w
          );
          checkSolved(next, activeWinId);
          return next;
        });
        return;
      }

      if ((alt && e.code === "Tab") || (alt && e.code === "KeyQ")) {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        const openWins = windows.filter((w) => !w.minimized);
        if (openWins.length > 1) {
          const curIdx = openWins.findIndex((w) => w.id === activeWinId);
          const nextId = openWins[(curIdx + 1) % openWins.length].id;
          setActiveWinId(nextId);
          checkSolved(windows, nextId);
        }
        return;
      }

      if ((ctrl && shift && e.code === "Escape") || (alt && shift && e.code === "Escape")) {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("taskmgr", "Диспетчер задач", [
          "CPU: 14% | RAM: 42%",
          "Процесс: Игра (Не отвечает)",
        ]);
        return;
      }

      if ((alt && e.code === "F4") || (alt && e.code === "KeyX")) {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        setWindows((prev) => {
          const next = prev.filter((w) => w.id !== activeWinId);
          const nextId = next.length > 0 ? next[0].id : null;
          setActiveWinId(nextId);
          checkSolved(next, nextId);
          return next;
        });
      }
    };

    const handleFocus = () => {
      if (pendingMetaHintRef.current && !isSolved) {
        pendingMetaHintRef.current = false;
        const usesMeta = level.keys.some((k) => k.id === "meta");
        if (usesMeta && !virtualModifiers.meta) {
          onToggleWinSticky();
          setStatusLine(
            "Windows перехватила клавишу Win — эмуляция Win включена автоматически, нажмите вторую клавишу (или Alt + клавиша)"
          );
        } else {
          setStatusLine(
            "Клавишу Win перехватила Windows — нажмите «Пуск» внизу, кейкап Win или Alt + клавиша"
          );
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("focus", handleFocus);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("focus", handleFocus);
    };
  }, [
    isSolved,
    locked,
    level.keys,
    virtualModifiers,
    activeWinId,
    windows,
    onToggleWinSticky,
    onStartTimer,
    openOSWindow,
    minimizeAllWindows,
    checkSolved,
  ]);

  return (
    <section className="flex h-[350px] flex-col overflow-hidden rounded-[14px] border border-border-subtle bg-bg-elevated">
      {/* Верхняя строка статуса + баннер эмуляции Win */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2 text-xs transition-colors",
          winStickyActive
            ? "border-accent/50 bg-accent/15 text-accent-faint"
            : "border-border-subtle bg-bg-elevated text-text-secondary"
        )}
      >
        <span className="font-medium">
          {winStickyActive
            ? "Клавиша Win активна — нажмите нужную букву на клавиатуре"
            : statusLine}
        </span>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleWinSticky}
            className={cn(
              "h-6 rounded-md border px-2 text-[11px] font-medium transition-colors",
              winStickyActive
                ? "border-accent bg-accent text-white shadow-[0_0_12px_color-mix(in_oklab,var(--bl-accent)_45%,transparent)]"
                : "border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong"
            )}
          >
            Win (эмуляция): {winStickyActive ? "ВКЛ" : "выкл"}
          </button>
          <span className="hidden font-mono text-[11px] sm:inline">
            или Alt + клавиша
          </span>
        </div>
      </div>

      {/* Рабочий стол */}
      <div
        onContextMenu={onContextMenuBlocked}
        className="relative flex-1 overflow-hidden p-4"
        style={{
          backgroundColor: "var(--bl-bg-elevated)",
          backgroundImage:
            "radial-gradient(ellipse 75% 70% at 25% 25%, color-mix(in oklab, var(--bl-accent) 24%, transparent), transparent 65%), radial-gradient(ellipse 65% 65% at 82% 80%, color-mix(in oklab, var(--bl-topic-windows) 14%, transparent), transparent 60%), radial-gradient(circle at 50% 50%, color-mix(in oklab, var(--bl-bg-card) 70%, transparent), var(--bl-bg-elevated))",
        }}
      >
        {/* Иконки рабочего стола в стиле Windows 11 */}
        <div className="grid w-44 grid-cols-2 gap-1.5">
          <button
            type="button"
            onDoubleClick={() =>
              openOSWindow("explorer", "Проводник", [
                "Документы",
                "Загрузки",
                "Проекты",
              ])
            }
            className="flex flex-col items-center gap-1.5 rounded-xl border border-transparent p-2 text-center text-[11px] text-text-primary transition-colors hover:border-text-primary/10 hover:bg-text-primary/5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-warning/35 bg-warning/20 text-warning shadow-sm">
              <Folder className="h-4.5 w-4.5" />
            </span>
            <span>Проводник</span>
          </button>

          <button
            type="button"
            onDoubleClick={() =>
              openOSWindow("settings", "Параметры Windows", [
                "Система и экран",
                "Язык и клавиатура",
                "Сеть и интернет",
              ])
            }
            className="flex flex-col items-center gap-1.5 rounded-xl border border-transparent p-2 text-center text-[11px] text-text-primary transition-colors hover:border-text-primary/10 hover:bg-text-primary/5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-accent/35 bg-accent/20 text-accent-soft shadow-sm">
              <Settings className="h-4.5 w-4.5" />
            </span>
            <span>Параметры</span>
          </button>

          <button
            type="button"
            onDoubleClick={() =>
              openOSWindow("terminal", "Терминал", [
                "BindOS Shell v1.0",
                "C:\\Users\\Student> _",
              ])
            }
            className="flex flex-col items-center gap-1.5 rounded-xl border border-transparent p-2 text-center text-[11px] text-text-primary transition-colors hover:border-text-primary/10 hover:bg-text-primary/5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-success/35 bg-success/20 text-success shadow-sm">
              <Terminal className="h-4.5 w-4.5" />
            </span>
            <span>Терминал</span>
          </button>

          <button
            type="button"
            onDoubleClick={() =>
              openOSWindow("explorer", "Загрузки", [
                "homework.pdf",
                "presentation.pptx",
              ])
            }
            className="flex flex-col items-center gap-1.5 rounded-xl border border-transparent p-2 text-center text-[11px] text-text-primary transition-colors hover:border-text-primary/10 hover:bg-text-primary/5"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-topic-windows/35 bg-topic-windows/20 text-topic-windows-ink shadow-sm">
              <Download className="h-4.5 w-4.5" />
            </span>
            <span>Загрузки</span>
          </button>

          <div className="flex flex-col items-center gap-1.5 rounded-xl border border-transparent p-2 text-center text-[11px] text-text-primary transition-colors hover:border-text-primary/10 hover:bg-text-primary/5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-text-muted/35 bg-text-muted/20 text-text-secondary shadow-sm">
              <Trash2 className="h-4.5 w-4.5" />
            </span>
            <span>Корзина</span>
          </div>
        </div>

        {/* Виджет-карточка справа на рабочем столе */}
        <aside className="pointer-events-none absolute right-4 top-4 hidden w-52 flex-col gap-2.5 rounded-2xl border border-text-primary/10 bg-bg-card/75 p-3.5 backdrop-blur-md md:flex">
          <div>
            <div className="font-mono text-2xl font-bold tracking-tight text-text-primary">
              {clockText}
            </div>
            <div className="text-xs capitalize text-text-secondary">{dateText}</div>
          </div>

          <div className="flex items-center justify-between border-t border-text-primary/10 pt-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-success">
              <Wifi className="h-3.5 w-3.5" />
              <span>Сеть: онлайн</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-accent/40 bg-accent/15 px-1.5 py-0.5 font-mono font-semibold text-accent-pale">
              <Globe className="h-3 w-3" />
              {desktopLayout}
            </span>
          </div>
        </aside>

        {/* Открытые перетаскиваемые окна */}
        {windows.map((win) => {
          if (win.minimized) return null;
          const isFocused = win.id === activeWinId;

          return (
            <div
              key={win.id}
              onMouseDown={() => setActiveWinId(win.id)}
              style={
                win.maximized
                  ? { left: 0, top: 0, width: "100%", height: "100%" }
                  : win.snap
                    ? {
                        left: win.snap === "left" ? 0 : "50%",
                        top: 0,
                        width: "50%",
                        height: "100%",
                      }
                    : { left: win.x, top: win.y, width: 290 }
              }
              className={cn(
                "absolute overflow-hidden rounded-[10px] border bg-bg-card/95 shadow-[0_18px_40px_rgba(0,0,0,0.65)] backdrop-blur-sm transition-shadow",
                isFocused
                  ? "z-20 border-accent shadow-[0_0_0_1px_color-mix(in_oklab,var(--bl-accent)_35%,transparent),0_20px_44px_rgba(0,0,0,0.75)]"
                  : "z-10 border-border-subtle"
              )}
            >
              <div
                onMouseDown={(e) => {
                  if (win.maximized || win.snap) return;
                  dragRef.current = {
                    winId: win.id,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: win.x,
                    origY: win.y,
                  };
                }}
                className="flex cursor-move select-none items-center justify-between border-b border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs font-semibold text-text-primary"
              >
                <span className="truncate">{win.title}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Свернуть"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      onStartTimer();
                      setWindows((prev) => {
                        const next = prev.map((w) =>
                          w.id === win.id ? { ...w, minimized: true } : w
                        );
                        checkSolved(next, activeWinId);
                        return next;
                      });
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded text-text-secondary hover:bg-text-primary/10 hover:text-text-primary"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Развернуть"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      onStartTimer();
                      setWindows((prev) => {
                        const next = prev.map((w) =>
                          w.id === win.id
                            ? { ...w, maximized: !w.maximized }
                            : w
                        );
                        checkSolved(next, activeWinId);
                        return next;
                      });
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded text-text-secondary hover:bg-text-primary/10 hover:text-text-primary"
                  >
                    <Square className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Закрыть"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      onStartTimer();
                      setWindows((prev) => {
                        const next = prev.filter((w) => w.id !== win.id);
                        const nextId = next.length > 0 ? next[0].id : null;
                        setActiveWinId(nextId);
                        checkSolved(next, nextId);
                        return next;
                      });
                    }}
                    className="flex h-5 w-5 items-center justify-center rounded text-text-secondary hover:bg-error/80 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 p-2.5 text-xs text-text-secondary">
                {win.id === "emoji_panel" ? (
                  <div className="grid grid-cols-6 gap-1.5" aria-label="Значки для сообщений">
                    {EMOJI_PANEL_ICONS.map(({ Icon, label }) => (
                      <span
                        key={label}
                        title={label}
                        className="flex h-9 items-center justify-center rounded-md border border-border-subtle bg-bg-primary text-text-primary"
                      >
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                    ))}
                  </div>
                ) : win.id === "win_search" ? (
                  <>
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.preventDefault();
                          setWindows((prev) => prev.filter((w) => w.id !== "win_search"));
                          return;
                        }
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        const [app] = searchApps(searchQuery);
                        if (!searchQuery.trim() || !app) {
                          onMistake("Напечатайте начало названия программы, например «кальк»");
                          return;
                        }
                        onStartTimer();
                        setWindows((prev) => prev.filter((w) => w.id !== "win_search"));
                        openOSWindow(app.id, app.title, app.content);
                      }}
                      placeholder="Начните печатать название программы…"
                      className="h-8 w-full rounded-md border border-border-strong bg-bg-primary px-2.5 text-xs text-text-primary outline-none focus:border-accent"
                    />
                    <span className="text-[11px] text-text-muted">
                      {searchQuery.trim() ? "Лучшее совпадение — Enter, чтобы открыть:" : "Программы:"}
                    </span>
                    {searchApps(searchQuery).map((app, idx) => (
                      <div
                        key={app.id}
                        className={cn(
                          "rounded-md border px-2.5 py-1.5 text-[11px]",
                          idx === 0 && searchQuery.trim()
                            ? "border-accent bg-accent/10 font-semibold text-text-primary"
                            : "border-border-subtle bg-bg-primary text-text-primary"
                        )}
                      >
                        {app.title}
                      </div>
                    ))}
                  </>
                ) : win.id === "run_dialog" ? (
                  <>
                    <span>Введите имя программы (notepad) и нажмите Enter:</span>
                    <input
                      ref={runInputRef}
                      type="text"
                      value={runCommand}
                      onChange={(e) => setRunCommand(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (matchesIgnoringLayout(runCommand, "notepad")) {
                            setWindows((prev) =>
                              prev.map((w) =>
                                w.id === "run_dialog"
                                  ? { ...w, minimized: true }
                                  : w
                              )
                            );
                            openOSWindow("notepad_app", "Блокнот (Запущен)", [
                              "Файл успешно запущен через Win + R",
                            ]);
                          } else {
                            onMistake(
                              "Введите команду notepad и нажмите Enter"
                            );
                          }
                        }
                      }}
                      placeholder="notepad"
                      className="h-8 w-full rounded-md border border-border-strong bg-bg-primary px-2.5 font-mono text-xs text-text-primary outline-none focus:border-accent"
                    />
                  </>
                ) : (
                  win.content.map((line, idx) => (
                    <div
                      key={`${win.id}-line-${idx}`}
                      className="rounded-md border border-border-subtle bg-bg-primary px-2.5 py-1.5 font-mono text-[11px] text-text-primary"
                    >
                      {line}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}

        {locked && (
          <button
            type="button"
            onClick={() => {
              setLocked(false);
              setStatusLine("С возвращением! Компьютер разблокирован");
            }}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 bg-[linear-gradient(160deg,color-mix(in_oklab,var(--bl-accent)_55%,black),var(--bl-accent))] text-white"
          >
            <span className="font-mono text-5xl font-bold tracking-tight">{clockText}</span>
            <span className="text-sm capitalize opacity-90">{dateText}</span>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-black/25 px-4 py-1.5 text-xs">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Компьютер заблокирован. Нажмите любую клавишу или кликните, чтобы войти
            </span>
          </button>
        )}
      </div>

      {/* Реалистичная панель задач Windows */}
      <div className="flex h-10 items-center justify-between border-t border-border-subtle bg-bg-elevated/95 pl-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleWinSticky}
            title="Пуск (нажмите, чтобы эмулировать клавишу Win)"
            aria-label="Пуск (нажмите, чтобы эмулировать клавишу Win)"
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-all",
              winStickyActive
                ? "border-accent bg-accent text-white shadow-[0_0_12px_color-mix(in_oklab,var(--bl-accent)_55%,transparent)]"
                : "border-border-subtle bg-bg-card text-text-primary hover:border-border-strong"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Пуск</span>
          </button>

          <div className="hidden items-center gap-1 border-r border-border-subtle pr-2 sm:flex">
            <button
              type="button"
              title="Проводник"
              aria-label="Проводник"
              onClick={() =>
                openOSWindow("explorer", "Проводник", [
                  "Документы",
                  "Загрузки",
                  "Проекты",
                ])
              }
              className="flex h-7 w-7 items-center justify-center rounded-md text-warning/80 hover:bg-text-primary/10"
            >
              <Folder className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Параметры"
              aria-label="Параметры"
              onClick={() =>
                openOSWindow("settings", "Параметры Windows", [
                  "Система и экран",
                  "Язык и клавиатура",
                  "Сеть и интернет",
                ])
              }
              className="flex h-7 w-7 items-center justify-center rounded-md text-accent-soft/80 hover:bg-text-primary/10"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
            <span
              title="Терминал"
              className="flex h-7 w-7 items-center justify-center rounded-md text-success/80 hover:bg-text-primary/10"
            >
              <Terminal className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {windows.map((win) => (
              <button
                key={`tb-${win.id}`}
                type="button"
                onClick={() => {
                  setWindows((prev) => {
                    const next = prev.map((w) =>
                      w.id === win.id ? { ...w, minimized: false } : w
                    );
                    setActiveWinId(win.id);
                    checkSolved(next, win.id);
                    return next;
                  });
                }}
                className={cn(
                  "h-7 rounded-md border px-2 text-xs font-medium transition-colors",
                  win.id === activeWinId && !win.minimized
                    ? "border-accent bg-accent/20 text-text-primary"
                    : "border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary"
                )}
              >
                {win.title}
              </button>
            ))}
          </div>
        </div>

        <div className="flex h-full items-center">
          <div className="flex items-center gap-2.5 px-2.5 text-text-secondary">
            <Wifi className="h-3.5 w-3.5" />
            <Volume2 className="h-3.5 w-3.5" />
            <span className="font-mono text-[11.5px] font-medium text-text-primary">
              {clockText}
            </span>
          </div>

          {/* Узкая полоска «Свернуть все окна» в самом правом краю панели задач */}
          <button
            type="button"
            onClick={minimizeAllWindows}
            title="Свернуть все окна (Win + D)"
            aria-label="Свернуть все окна"
            className="h-full w-3 border-l border-border-subtle bg-bg-card/60 transition-colors hover:bg-accent/40"
          />
        </div>
      </div>
    </section>
  );
}
