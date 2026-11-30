import { useCallback, useEffect, useRef, useState } from "react";
import { Folder, Settings } from "lucide-react";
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
  const runInputRef = useRef<HTMLInputElement | null>(null);
  const pendingMetaHintRef = useRef(false);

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
          "Клавишу Win перехватила Windows — нажмите кейкап Win на экране или Alt + клавиша"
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
    <section className="flex min-h-[410px] flex-col overflow-hidden rounded-[14px] border border-[#27272A] bg-[#0B0D14]">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#27272A] bg-[#111114] px-3.5 py-2.5 text-xs text-[#A1A1AA]">
        <span>
          Интерактивный рабочий стол Windows · окна открываются и переключаются
          в реальном времени
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleWinSticky}
            className={cn(
              "h-7 rounded-md border px-2.5 text-[11.5px] font-medium transition-colors",
              winStickyActive
                ? "border-[#6366F1]/50 bg-[#6366F1]/15 text-[#E0E7FF]"
                : "border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
            )}
          >
            Клавиша Win (эмуляция): {winStickyActive ? "ВКЛ" : "выкл"}
          </button>
          <span className="font-mono text-[11.5px]">
            Запасной префикс: Alt + клавиша
          </span>
        </div>
      </div>

      {/* Рабочий стол */}
      <div
        onContextMenu={onContextMenuBlocked}
        className="relative flex min-h-[310px] flex-1 flex-wrap items-start content-start gap-4 bg-[#0A0B10] p-4"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.14), transparent 55%), radial-gradient(circle at 80% 80%, rgba(16, 185, 129, 0.08), transparent 50%)",
        }}
      >
        <div className="flex w-24 flex-col gap-3">
          <div className="flex flex-col items-center gap-1.5 rounded-lg border border-transparent p-2 text-center text-[11.5px] text-[#A1A1AA] hover:border-[#27272A] hover:bg-white/5">
            <Folder className="h-5 w-5" />
            <span>Проводник</span>
          </div>
          <div className="flex flex-col items-center gap-1.5 rounded-lg border border-transparent p-2 text-center text-[11.5px] text-[#A1A1AA] hover:border-[#27272A] hover:bg-white/5">
            <Settings className="h-5 w-5" />
            <span>Параметры</span>
          </div>
        </div>

        <div className="flex flex-1 flex-wrap items-start gap-3.5">
          {windows.map((win) => {
            if (win.minimized) return null;
            const isFocused = win.id === activeWinId;

            return (
              <div
                key={win.id}
                onClick={() => setActiveWinId(win.id)}
                className={cn(
                  "overflow-hidden rounded-[10px] border bg-[#18181B] shadow-[0_18px_40px_rgba(0,0,0,0.65)] transition-all",
                  win.maximized ? "w-full" : "w-[310px]",
                  isFocused
                    ? "border-[#6366F1] shadow-[0_0_0_1px_rgba(99,102,241,0.35),0_20px_44px_rgba(0,0,0,0.75)]"
                    : "border-[#27272A]"
                )}
              >
                <div className="flex items-center justify-between border-b border-[#27272A] bg-[#111114] px-3 py-2 text-xs font-semibold text-[#FAFAFA]">
                  <span>{win.title}</span>
                  <span className="font-mono text-[11px] text-[#A1A1AA]">
                    {isFocused ? "Активно" : ""}
                  </span>
                </div>

                <div className="flex flex-col gap-2 p-3 text-xs text-[#A1A1AA]">
                  {win.id === "run_dialog" ? (
                    <>
                      <span>
                        Введите имя программы (например: notepad) и нажмите
                        Enter:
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
                        className="rounded-md border border-[#27272A] bg-[#09090B] px-2.5 py-1.5 font-mono text-[11.5px] text-[#FAFAFA]"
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

      {/* Панель задач */}
      <div className="flex h-10 items-center justify-between gap-2.5 border-t border-[#27272A] bg-[#111114]/95 px-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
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
                "h-7 rounded-md border px-2.5 text-xs font-medium transition-colors",
                win.id === activeWinId && !win.minimized
                  ? "border-[#6366F1] bg-[#6366F1]/15 text-[#FAFAFA]"
                  : "border-[#27272A] bg-[#18181B] text-[#A1A1AA] hover:text-[#FAFAFA]"
              )}
            >
              {win.title}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11.5px] text-[#A1A1AA]">
          {statusLine}
        </span>
      </div>
    </section>
  );
}

