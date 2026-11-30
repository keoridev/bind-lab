import { useCallback, useEffect, useRef, useState } from "react";
import {
  Folder,
  LayoutGrid,
  Settings,
  Terminal,
  Volume2,
  Wifi,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn } from "@/shared/lib";

interface OSWindow {
  id: string;
  title: string;
  minimized: boolean;
  maximized: boolean;
  content: string[];
}

interface WindowsSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  winStickyActive: boolean;
  onToggleWinSticky: () => void;
  onStartTimer: () => void;
  onSolved: () => void;
  onMistake: (reason: string) => void;
  onContextMenuBlocked: (e: React.MouseEvent) => void;
}

function getCurrentClock(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

export function WindowsSimulator({
  level,
  isSolved,
  winStickyActive,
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
  const runInputRef = useRef<HTMLInputElement | null>(null);
  const pendingMetaHintRef = useRef(false);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClockText(getCurrentClock());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const checkSolved = useCallback(
    (nextWindows: OSWindow[], nextActiveId: string | null) => {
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
          passed = nextWindows.some(
            (w) => w.id === "win_search" && !w.minimized
          );
          break;
        case "win9":
          passed = nextWindows.some(
            (w) => w.id === "explorer" && w.maximized
          );
          break;
        case "win10":
          passed = !nextWindows.some((w) => w.id === "banner");
          break;
      }

      if (passed) onSolved();
    },
    [isSolved, level.id, onSolved]
  );

  // Начальное состояние окон для каждого уровня Windows
  useEffect(() => {
    setRunCommand("");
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
            content: ["Документы", "Загрузки", "Проекты"],
          },
          {
            id: "notes",
            title: "Заметки",
            minimized: false,
            maximized: false,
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
            content: ["Черновик статьи"],
          },
          {
            id: "explorer",
            title: "Проводник",
            minimized: false,
            maximized: false,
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
            content: ["C:\\Users\\Student\\Projects"],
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
            content: ["Закройте это окно с клавиатуры"],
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
        const next = exists
          ? prev.map((w) => (w.id === id ? { ...w, minimized: false } : w))
          : [...prev, { id, title, minimized: false, maximized: false, content }];
        setActiveWinId(id);
        setStatusLine(`Открыто окно: ${title}`);
        checkSolved(next, id);
        return next;
      });
    },
    [checkSolved]
  );

  // Глобальный перехват горячих клавиш Windows
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isSolved) return;
      const winPressed = e.metaKey || winStickyActive || e.altKey;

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
        onStartTimer();
        setWindows((prev) => {
          const next = prev.map((w) => ({ ...w, minimized: true }));
          setStatusLine("Все окна свернуты (Win + D)");
          checkSolved(next, activeWinId);
          return next;
        });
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

      if (winPressed && e.code === "KeyS") {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("win_search", "Поиск Windows", [
          "Приложения: Блокнот, Проводник, Терминал",
          "Документы: Отчет.txt",
        ]);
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

      if ((e.altKey && e.code === "Tab") || (e.altKey && e.code === "KeyQ")) {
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

      if (
        (e.ctrlKey && e.shiftKey && e.code === "Escape") ||
        (e.altKey && e.shiftKey && e.code === "Escape")
      ) {
        e.preventDefault();
        pendingMetaHintRef.current = false;
        onStartTimer();
        openOSWindow("taskmgr", "Диспетчер задач", [
          "CPU: 14% | RAM: 42%",
          "Процесс: Игра (Не отвечает)",
        ]);
        return;
      }

      if ((e.altKey && e.code === "F4") || (e.altKey && e.code === "KeyX")) {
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
        setStatusLine(
          "Клавишу Win перехватила Windows — нажмите «Пуск» внизу или Alt + клавиша"
        );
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
    winStickyActive,
    activeWinId,
    windows,
    onStartTimer,
    openOSWindow,
    checkSolved,
  ]);

  return (
    <section className="flex h-[350px] flex-col overflow-hidden rounded-[14px] border border-[#27272A] bg-[#0B0D14]">
      {/* Верхняя строка статуса + баннер эмуляции Win */}
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b px-3.5 py-2 text-xs transition-colors",
          winStickyActive
            ? "border-[#6366F1]/50 bg-[#6366F1]/15 text-[#E0E7FF]"
            : "border-[#27272A] bg-[#111114] text-[#A1A1AA]"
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
                ? "border-[#6366F1] bg-[#6366F1] text-white shadow-[0_0_12px_rgba(99,102,241,0.45)]"
                : "border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
            )}
          >
            Win (эмуляция): {winStickyActive ? "ВКЛ" : "выкл"}
          </button>
          <span className="hidden font-mono text-[11px] sm:inline">
            или Alt + клавиша
          </span>
        </div>
      </div>

      {/* Рабочий стол со стильным градиентом */}
      <div
        onContextMenu={onContextMenuBlocked}
        className="relative flex flex-1 flex-wrap items-start content-start gap-4 overflow-y-auto p-4"
        style={{
          backgroundColor: "#0D101B",
          backgroundImage:
            "radial-gradient(ellipse 75% 70% at 25% 25%, rgba(99, 102, 241, 0.24), transparent 65%), radial-gradient(ellipse 65% 65% at 82% 80%, rgba(56, 189, 248, 0.14), transparent 60%), radial-gradient(circle at 50% 50%, rgba(30, 32, 48, 0.7), #0B0D14)",
        }}
      >
        <div className="flex w-20 flex-col gap-2.5">
          <div className="flex flex-col items-center gap-1 rounded-lg border border-transparent p-2 text-center text-[11px] text-zinc-300 hover:border-white/10 hover:bg-white/5">
            <Folder className="h-5 w-5 text-amber-300/90" />
            <span>Проводник</span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-lg border border-transparent p-2 text-center text-[11px] text-zinc-300 hover:border-white/10 hover:bg-white/5">
            <Settings className="h-5 w-5 text-indigo-300/90" />
            <span>Параметры</span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-lg border border-transparent p-2 text-center text-[11px] text-zinc-300 hover:border-white/10 hover:bg-white/5">
            <Terminal className="h-5 w-5 text-emerald-300/90" />
            <span>Терминал</span>
          </div>
        </div>

        <div className="flex flex-1 flex-wrap items-start gap-3">
          {windows.map((win) => {
            if (win.minimized) return null;
            const isFocused = win.id === activeWinId;

            return (
              <div
                key={win.id}
                onClick={() => setActiveWinId(win.id)}
                className={cn(
                  "overflow-hidden rounded-[10px] border bg-[#18181B]/95 shadow-[0_18px_40px_rgba(0,0,0,0.65)] backdrop-blur-sm transition-all",
                  win.maximized ? "w-full" : "w-[290px]",
                  isFocused
                    ? "border-[#6366F1] shadow-[0_0_0_1px_rgba(99,102,241,0.35),0_20px_44px_rgba(0,0,0,0.75)]"
                    : "border-[#27272A]"
                )}
              >
                <div className="flex items-center justify-between border-b border-[#27272A] bg-[#111114] px-3 py-1.5 text-xs font-semibold text-[#FAFAFA]">
                  <span>{win.title}</span>
                  <span className="font-mono text-[10.5px] text-[#A1A1AA]">
                    {isFocused ? "Активно" : ""}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5 p-2.5 text-xs text-[#A1A1AA]">
                  {win.id === "run_dialog" ? (
                    <>
                      <span>
                        Введите имя программы (notepad) и нажмите Enter:
                      </span>
                      <input
                        ref={runInputRef}
                        type="text"
                        value={runCommand}
                        onChange={(e) => setRunCommand(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (runCommand.trim().toLowerCase() === "notepad") {
                              setWindows((prev) =>
                                prev.map((w) =>
                                  w.id === "run_dialog"
                                    ? { ...w, minimized: true }
                                    : w
                                )
                              );
                              openOSWindow(
                                "notepad_app",
                                "Блокнот (Запущен)",
                                ["Файл успешно запущен через Win + R"]
                              );
                            } else {
                              onMistake(
                                "Введите команду notepad и нажмите Enter"
                              );
                            }
                          }
                        }}
                        placeholder="notepad"
                        className="h-8 w-full rounded-md border border-[#3F3F46] bg-[#09090B] px-2.5 font-mono text-xs text-[#FAFAFA] outline-none focus:border-[#6366F1]"
                      />
                    </>
                  ) : (
                    win.content.map((line, idx) => (
                      <div
                        key={`${win.id}-line-${idx}`}
                        className="rounded-md border border-[#27272A] bg-[#09090B] px-2.5 py-1.5 font-mono text-[11px] text-[#FAFAFA]"
                      >
                        {line}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Реалистичная панель задач Windows */}
      <div className="flex h-10 items-center justify-between gap-2 border-t border-[#27272A] bg-[#111114]/95 px-2.5">
        <div className="flex items-center gap-1.5">
          {/* Кнопка Пуск (синхронизирована с Win-эмуляцией) */}
          <button
            type="button"
            onClick={onToggleWinSticky}
            title="Пуск (нажмите, чтобы эмулировать клавишу Win)"
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-all",
              winStickyActive
                ? "border-[#6366F1] bg-[#6366F1] text-white shadow-[0_0_12px_rgba(99,102,241,0.55)]"
                : "border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:border-[#3F3F46]"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Пуск</span>
          </button>

          {/* Закрепленные иконки приложений */}
          <div className="hidden items-center gap-1 border-r border-[#27272A] pr-2 sm:flex">
            <span
              title="Проводник"
              className="flex h-7 w-7 items-center justify-center rounded-md text-amber-300/80 hover:bg-white/5"
            >
              <Folder className="h-3.5 w-3.5" />
            </span>
            <span
              title="Параметры"
              className="flex h-7 w-7 items-center justify-center rounded-md text-indigo-300/80 hover:bg-white/5"
            >
              <Settings className="h-3.5 w-3.5" />
            </span>
            <span
              title="Терминал"
              className="flex h-7 w-7 items-center justify-center rounded-md text-emerald-300/80 hover:bg-white/5"
            >
              <Terminal className="h-3.5 w-3.5" />
            </span>
          </div>

          {/* Открытые окна */}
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
                    ? "border-[#6366F1] bg-[#6366F1]/20 text-[#FAFAFA]"
                    : "border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA]"
                )}
              >
                {win.title}
              </button>
            ))}
          </div>
        </div>

        {/* Системный трей с часами */}
        <div className="flex items-center gap-2.5 rounded-md px-2 py-1 text-[#A1A1AA]">
          <Wifi className="h-3.5 w-3.5" />
          <Volume2 className="h-3.5 w-3.5" />
          <span className="font-mono text-[11.5px] font-medium text-[#FAFAFA]">
            {clockText}
          </span>
        </div>
      </div>
    </section>
  );
}
