import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Calculator,
  Download,
  Folder,
  Heart,
  Laugh,
  Lock,
  Palette,
  PartyPopper,
  Pencil,
  Settings,
  Smile,
  Star,
  Terminal,
  ThumbsUp,
  Trash2,
  Trophy,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import type { VirtualModifiers } from "@/entities/session";
import { useSystemKeyboardStore } from "@/features/system-keyboard";
import {
  cn,
  detectLayoutFromChar,
  matchesIgnoringLayout,
  type KeyboardLayout,
} from "@/shared/lib";
import { appIcon } from "../lib/appIcons";
import { getCurrentClock, getCurrentDateRu } from "../lib/clock";
import { isFlyout } from "../lib/appKinds";
import { isUnlockKey } from "../lib/lock";
import { searchApps } from "../lib/searchApps";
import {
  buildInitialWindows,
  isLevelSolved,
  nextWindowId,
  openWindow,
  targetKeyLabel,
  type OSWindow,
  type SolveExtra,
} from "../lib/windowModel";
import { AppContent } from "./AppContent";
import { Flyout } from "./Flyout";
import { StartMenu } from "./StartMenu";
import { Taskbar } from "./Taskbar";
import { WindowFrame } from "./WindowFrame";
import { WinKeyHelper } from "./WinKeyHelper";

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

const EXPLORER: [string, string, string[]] = ["explorer", "Проводник", ["Документы", "Загрузки", "Проекты"]];
const SETTINGS: [string, string, string[]] = [
  "settings",
  "Параметры Windows",
  ["Система и экран", "Язык и клавиатура", "Сеть и интернет"],
];
const TERMINAL: [string, string, string[]] = ["terminal", "Терминал", ["BindOS Shell v1.0", "C:\\Users\\Student> _"]];

/** Обои в духе Windows 11: тёмно-синий фон и мягкая «вспышка». Одинаковы в обеих темах, как картинка. */
const WALLPAPER: React.CSSProperties = {
  backgroundColor: "#0b1530",
  backgroundImage: [
    "radial-gradient(ellipse 55% 70% at 50% 115%, rgba(96,165,250,0.75), transparent 70%)",
    "radial-gradient(ellipse 40% 55% at 30% 95%, rgba(59,130,246,0.55), transparent 70%)",
    "radial-gradient(ellipse 40% 55% at 72% 95%, rgba(129,140,248,0.45), transparent 70%)",
    "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(30,58,138,0.55), transparent 70%)",
  ].join(", "),
};

const DESKTOP_ICON =
  "flex w-[76px] flex-col items-center gap-0.5 rounded-md border border-transparent p-1 text-center text-[11px] text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.8)] transition-colors hover:border-white/15 hover:bg-white/10";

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
  const [init] = useState(() => buildInitialWindows(level.id));
  const [windows, setWindows] = useState<OSWindow[]>(init.windows);
  const [activeWinId, setActiveWinId] = useState<string | null>(init.active);
  const [runCommand, setRunCommand] = useState("");
  const [statusLine, setStatusLine] = useState("Рабочий стол активен");
  const [statusDone, setStatusDone] = useState(false);
  const [clockText, setClockText] = useState(getCurrentClock);
  const [dateText] = useState(getCurrentDateRu);
  const [dateShort] = useState(() => new Date().toLocaleDateString("ru-RU"));
  const [desktopLayout, setDesktopLayout] = useState<KeyboardLayout>("RU");
  const [locked, setLocked] = useState(false);
  const runInputRef = useRef<HTMLInputElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingMetaHintRef = useRef(false);
  const [startOpen, setStartOpen] = useState(false);
  /** Win зажата и ещё не использована в сочетании: при отпускании откроет «Пуск». */
  const metaAloneRef = useRef(false);

  const dragRef = useRef<{
    winId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const winStickyActive = virtualModifiers.meta;
  const usesWin = level.keys.some((k) => k.id === "meta");
  const targetKey = targetKeyLabel(level.keys);
  const systemCapture = useSystemKeyboardStore((s) => s.status.enabled && s.status.hookActive);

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
            ? { ...w, x: Math.max(0, drag.origX + dx), y: Math.max(0, drag.origY + dy) }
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

  const report = useCallback((text: string, done = true) => {
    setStatusLine(text);
    setStatusDone(done);
  }, []);

  /**
   * Применить новое состояние рабочего стола и проверить задание.
   * Состояние считается здесь, а не внутри setState-апдейтера: иначе onSolved
   * обновлял бы страницу во время рендера симулятора.
   */
  const commit = useCallback(
    (next: OSWindow[], nextActive: string | null, extra?: SolveExtra) => {
      setWindows(next);
      setActiveWinId(nextActive);
      if (!isSolved && isLevelSolved(level.id, next, nextActive, extra)) onSolved();
    },
    [isSolved, level.id, onSolved]
  );

  const openOSWindow = useCallback(
    (id: string, title: string, content: string[]) => {
      setStartOpen(false);
      commit(openWindow(windows, id, title, content), id);
      report(`Открыто окно: ${title}`);
    },
    [commit, report, windows]
  );

  const minimizeAllWindows = useCallback(() => {
    onStartTimer();
    commit(
      windows.map((w) => ({ ...w, minimized: true })),
      activeWinId
    );
    report("Все окна свёрнуты (Win + D)");
  }, [activeWinId, commit, onStartTimer, report, windows]);

  const minimizeWindow = (id: string) => {
    onStartTimer();
    commit(
      windows.map((w) => (w.id === id ? { ...w, minimized: true } : w)),
      activeWinId
    );
  };

  const toggleMaximize = (id: string) => {
    onStartTimer();
    commit(
      windows.map((w) => (w.id === id ? { ...w, maximized: !w.maximized, snap: undefined } : w)),
      id
    );
  };

  const closeWindow = (id: string | null) => {
    if (!id) return;
    const next = windows.filter((w) => w.id !== id);
    const nextId = next.find((w) => !w.minimized)?.id ?? null;
    commit(next, nextId);
  };

  const activateWindow = (id: string) => {
    commit(
      windows.map((w) => (w.id === id ? { ...w, minimized: false } : w)),
      id
    );
  };

  // Горячие клавиши Windows (физические + виртуальные модификаторы).
  // Обработчик обновляется каждый рендер, а слушатель окна ставится один раз:
  // если переподписываться на каждый рендер, нажатие Alt перерисует страницу прямо
  // во время события, и снятый слушатель не получит следующую клавишу.
  const handlersRef = useRef<{
    keydown: (e: KeyboardEvent) => void;
    keyup: (e: KeyboardEvent) => void;
    focus: () => void;
  } | null>(null);

  /** Закрыть «Пуск» и все шторки (клик мимо, Esc). */
  const dismissOverlays = () => {
    setStartOpen(false);
    if (windows.some((w) => isFlyout(w.id))) {
      const rest = windows.filter((w) => !isFlyout(w.id));
      setWindows(rest);
      if (activeWinId && isFlyout(activeWinId)) setActiveWinId(rest[rest.length - 1]?.id ?? null);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 && /[а-яА-ЯёЁa-zA-Z]/.test(e.key)) {
        setDesktopLayout((prev) => detectLayoutFromChar(e.key, prev));
      }
      if (locked) {
        e.preventDefault();
        if (!isUnlockKey(e)) return;
        setLocked(false);
        report("С возвращением! Компьютер разблокирован");
        return;
      }
      const ctrl = e.ctrlKey || virtualModifiers.ctrl;
      const shift = e.shiftKey || virtualModifiers.shift;
      const alt = e.altKey || virtualModifiers.alt;
      const meta = e.metaKey || virtualModifiers.meta;
      const winPressed = meta || alt;

      if (winPressed && WIN_SIM_CODES.has(e.code)) e.preventDefault();

      if (e.code === "MetaLeft" || e.code === "MetaRight") {
        if (!e.repeat) metaAloneRef.current = true;
        pendingMetaHintRef.current = true;
        return;
      }
      // Win + другая клавиша — это сочетание, «Пуск» по отпусканию Win уже не откроется
      if (meta) metaAloneRef.current = false;

      if (e.code === "Escape" && (startOpen || windows.some((w) => isFlyout(w.id)))) {
        e.preventDefault();
        dismissOverlays();
        return;
      }
      if (isSolved) return;

      const handled = (action: () => void) => {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        action();
      };

      if (winPressed && e.code === "KeyE") return handled(() => openOSWindow(...EXPLORER));
      if (winPressed && e.code === "KeyD") return handled(minimizeAllWindows);
      if (winPressed && e.code === "KeyI") return handled(() => openOSWindow(...SETTINGS));
      if (winPressed && e.code === "KeyR") {
        return handled(() => {
          openOSWindow("run_dialog", "Выполнить", []);
          requestAnimationFrame(() => runInputRef.current?.focus());
        });
      }
      if (winPressed && e.code === "KeyV") {
        return handled(() =>
          openOSWindow("clipboard_hist", "История буфера обмена", [
            "1. SYS-8492-ALPHA",
            "2. https://docs.dev",
            "3. Привет World",
          ])
        );
      }
      if (winPressed && shift && e.code === "KeyS") {
        return handled(() =>
          openOSWindow("snip", "Ножницы — снимок экрана", [
            "Выделите рамкой нужную часть экрана",
            "Снимок уже в буфере: вставьте его в документ через Ctrl + V",
          ])
        );
      }
      if (winPressed && e.code === "KeyL") {
        return handled(() => {
          setLocked(true);
          report("Компьютер заблокирован (Win + L)");
          commit(windows, activeWinId, { locked: true });
        });
      }
      if (winPressed && (e.code === "ArrowLeft" || e.code === "ArrowRight")) {
        return handled(() => {
          if (!activeWinId) return;
          const side: OSWindow["snap"] = e.code === "ArrowLeft" ? "left" : "right";
          commit(
            windows.map((w) =>
              w.id === activeWinId ? { ...w, maximized: false, minimized: false, snap: side } : w
            ),
            activeWinId
          );
          report(side === "left" ? "Окно прижато к левой половине экрана" : "Окно прижато к правой половине экрана");
        });
      }
      if (winPressed && e.code === "Period") return handled(() => openOSWindow("emoji_panel", "Эмодзи", []));
      if (winPressed && e.code === "KeyS") {
        return handled(() => {
          setSearchQuery("");
          openOSWindow("win_search", "Поиск Windows", []);
          requestAnimationFrame(() => searchInputRef.current?.focus());
        });
      }
      if (winPressed && e.code === "ArrowUp") {
        return handled(() => {
          commit(
            windows.map((w) => (w.id === activeWinId ? { ...w, maximized: true, snap: undefined } : w)),
            activeWinId
          );
          report("Окно развёрнуто на весь экран");
        });
      }
      if (alt && (e.code === "Tab" || e.code === "KeyQ")) {
        return handled(() => {
          const nextId = nextWindowId(windows, activeWinId);
          if (nextId !== activeWinId) {
            commit(windows, nextId);
            report(`Переключено на: ${windows.find((w) => w.id === nextId)?.title ?? ""}`);
          }
        });
      }
      if ((ctrl || alt) && shift && e.code === "Escape") {
        return handled(() =>
          openOSWindow("taskmgr", "Диспетчер задач", ["CPU: 14% | RAM: 42%", "Процесс: Игра (Не отвечает)"])
        );
      }
      if (alt && (e.code === "F4" || e.code === "KeyX")) {
        return handled(() => {
          const title = windows.find((w) => w.id === activeWinId)?.title;
          closeWindow(activeWinId);
          if (title) report(`Окно «${title}» закрыто`);
        });
      }
    };

    // Windows забрала Win себе (открылся «Пуск», окно браузера потеряло фокус).
    // Когда ученик вернулся, включаем виртуальный Win — он держится, пока не нажата вторая клавиша.
    const handleFocus = () => {
      if (!pendingMetaHintRef.current || isSolved) return;
      pendingMetaHintRef.current = false;
      if (usesWin && !virtualModifiers.meta) {
        onToggleWinSticky();
        report("Windows забрала клавишу Win себе — включили виртуальный Win", false);
      } else {
        report("Клавишу Win забрала Windows — нажмите кнопку Win над рабочим столом или Alt + клавиша", false);
      }
    };

    // Win нажата и отпущена сама по себе — как в настоящей Windows, открывается «Пуск»
    const handleKeyUp = (e: KeyboardEvent) => {
      if ((e.code !== "MetaLeft" && e.code !== "MetaRight") || !metaAloneRef.current) return;
      metaAloneRef.current = false;
      if (locked) return;
      setStartOpen((open) => !open);
    };

    handlersRef.current = { keydown: handleKeyDown, keyup: handleKeyUp, focus: handleFocus };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => handlersRef.current?.keydown(e);
    const onKeyUp = (e: KeyboardEvent) => handlersRef.current?.keyup(e);
    const onFocus = () => handlersRef.current?.focus();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const renderContent = (win: OSWindow) => {
    if (win.id === "emoji_panel") {
      return (
        <div className="grid grid-cols-6 gap-1.5" aria-label="Значки для сообщений">
          {EMOJI_PANEL_ICONS.map(({ Icon, label }) => (
            <span
              key={label}
              title={label}
              className="flex h-9 items-center justify-center rounded-md bg-bg-primary text-text-primary hover:bg-text-primary/10"
            >
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
          ))}
        </div>
      );
    }
    if (win.id === "win_search") {
      const results = searchApps(searchQuery);
      return (
        <>
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeWindow("win_search");
                return;
              }
              if (e.key !== "Enter") return;
              e.preventDefault();
              const [app] = results;
              if (!searchQuery.trim() || !app) {
                onMistake("Напечатайте начало названия программы, например «кальк»");
                return;
              }
              onStartTimer();
              const withoutSearch = windows.filter((w) => w.id !== "win_search");
              commit(openWindow(withoutSearch, app.id, app.title, app.content), app.id);
              report(`Открыто окно: ${app.title}`);
            }}
            placeholder="Начните печатать название программы…"
            className="h-9 w-full rounded-full border border-border-strong bg-bg-primary px-3.5 text-xs text-text-primary outline-none focus:border-accent"
          />
          <span className="px-1 pt-1 text-[11px] text-text-muted">
            {searchQuery.trim() ? "Лучшее совпадение — Enter, чтобы открыть:" : "Программы:"}
          </span>
          {results.map((app, idx) => {
            const { Icon, tone } = appIcon(app.id);
            return (
              <div
                key={app.id}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[11px] text-text-primary",
                  idx === 0 && searchQuery.trim() ? "bg-accent/15 font-semibold" : "hover:bg-text-primary/5"
                )}
              >
                <Icon className={cn("h-3.5 w-3.5", tone)} aria-hidden="true" />
                {app.title}
              </div>
            );
          })}
        </>
      );
    }
    if (win.id === "run_dialog") {
      return (
        <>
          <span>Введите имя программы (notepad) и нажмите Enter:</span>
          <input
            ref={runInputRef}
            type="text"
            value={runCommand}
            onChange={(e) => setRunCommand(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (!matchesIgnoringLayout(runCommand, "notepad")) {
                onMistake("Введите команду notepad и нажмите Enter");
                return;
              }
              const hidden = windows.map((w) => (w.id === "run_dialog" ? { ...w, minimized: true } : w));
              commit(
                openWindow(hidden, "notepad_app", "Блокнот (Запущен)", ["Файл успешно запущен через Win + R"]),
                "notepad_app"
              );
              report("Открыто окно: Блокнот");
            }}
            placeholder="notepad"
            className="h-8 w-full rounded-md border border-border-strong bg-bg-primary px-2.5 font-mono text-xs text-text-primary outline-none focus:border-accent"
          />
        </>
      );
    }
    const { Icon, tone } = appIcon(win.id);
    return win.content.map((line, idx) => (
      <div
        key={`${win.id}-line-${idx}`}
        className="flex items-center gap-2 rounded-md px-2 py-1.5 font-mono text-[11px] text-text-primary hover:bg-text-primary/5"
      >
        {win.id === "explorer" ? (
          <Folder className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
        ) : (
          <Icon className={cn("h-3.5 w-3.5 shrink-0 opacity-60", tone)} aria-hidden="true" />
        )}
        {line}
      </div>
    ));
  };

  return (
    <section className="flex h-[540px] flex-col overflow-hidden rounded-[14px] border border-border-subtle bg-bg-card shadow-card">
      <WinKeyHelper
        status={statusLine}
        done={statusDone}
        usesWin={usesWin}
        winHeld={winStickyActive}
        targetKey={targetKey}
        systemCapture={systemCapture}
        onToggleWin={onToggleWinSticky}
      />

      {/* Рабочий стол */}
      <div
        onContextMenu={onContextMenuBlocked}
        onMouseDown={dismissOverlays}
        className="relative flex-1 overflow-hidden"
        style={WALLPAPER}
      >
        <div className="flex h-full w-[92px] flex-col gap-1 p-2">
          <button type="button" onDoubleClick={() => openOSWindow(...EXPLORER)} className={DESKTOP_ICON}>
            <Folder className="h-7 w-7 fill-amber-300/80 text-amber-300" aria-hidden="true" />
            Проводник
          </button>
          <button type="button" onDoubleClick={() => openOSWindow(...SETTINGS)} className={DESKTOP_ICON}>
            <Settings className="h-7 w-7 text-sky-300" aria-hidden="true" />
            Параметры
          </button>
          <button type="button" onDoubleClick={() => openOSWindow(...TERMINAL)} className={DESKTOP_ICON}>
            <Terminal className="h-7 w-7 text-emerald-300" aria-hidden="true" />
            Терминал
          </button>
          <button
            type="button"
            onDoubleClick={() => openOSWindow("explorer", "Загрузки", ["homework.pdf", "presentation.pptx"])}
            className={DESKTOP_ICON}
          >
            <Download className="h-7 w-7 text-sky-300" aria-hidden="true" />
            Загрузки
          </button>
          <div className={DESKTOP_ICON}>
            <Trash2 className="h-7 w-7 text-slate-200" aria-hidden="true" />
            Корзина
          </div>
        </div>

        {windows.map((win) =>
          win.minimized ? null : isFlyout(win.id) ? (
            <Flyout key={win.id} id={win.id} title={win.title} onClose={() => closeWindow(win.id)}>
              {renderContent(win)}
            </Flyout>
          ) : (
            <WindowFrame
              key={win.id}
              win={win}
              focused={win.id === activeWinId}
              onFocus={() => setActiveWinId(win.id)}
              onDragStart={(e) => {
                if (win.maximized || win.snap) return;
                dragRef.current = {
                  winId: win.id,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: win.x,
                  origY: win.y,
                };
              }}
              onMinimize={() => minimizeWindow(win.id)}
              onToggleMaximize={() => toggleMaximize(win.id)}
              onClose={() => {
                onStartTimer();
                closeWindow(win.id);
              }}
            >
              <AppContent win={win} />
            </WindowFrame>
          )
        )}

        {startOpen && (
          <StartMenu
            onLaunch={(app) => {
              onStartTimer();
              openOSWindow(app.id, app.title, app.content);
            }}
            onClose={() => setStartOpen(false)}
          />
        )}

        {locked && (
          <button
            type="button"
            onClick={() => {
              setLocked(false);
              report("С возвращением! Компьютер разблокирован");
            }}
            style={WALLPAPER}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-1 text-white backdrop-blur"
          >
            <span className="text-6xl font-semibold tracking-tight">{clockText}</span>
            <span className="text-sm capitalize opacity-90">{dateText}</span>
            <span className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-4 py-1.5 text-xs backdrop-blur">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Компьютер заблокирован. Нажмите любую клавишу или кликните, чтобы войти
            </span>
          </button>
        )}
      </div>

      <Taskbar
        windows={windows}
        activeId={activeWinId}
        startActive={startOpen}
        layout={desktopLayout}
        clockText={clockText}
        dateShort={dateShort}
        onStart={() => setStartOpen((open) => !open)}
        onSearch={() => {
          onStartTimer();
          setSearchQuery("");
          openOSWindow("win_search", "Поиск Windows", []);
          requestAnimationFrame(() => searchInputRef.current?.focus());
        }}
        onOpen={(app) => openOSWindow(...(app === "explorer" ? EXPLORER : app === "settings" ? SETTINGS : TERMINAL))}
        onActivate={activateWindow}
        onShowDesktop={minimizeAllWindows}
      />
    </section>
  );
}
