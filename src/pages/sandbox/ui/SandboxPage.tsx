import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { useKeyboardEngine } from "@/features/keyboard-engine";
import { ROUTES } from "@/shared/config";
import { BrowserSimulator } from "@/widgets/browser-simulator";
import { DualWorkspace } from "@/widgets/dual-workspace";
import { MouseSimulator } from "@/widgets/mouse-simulator";
import { TaskBanner } from "@/widgets/task-banner";
import { TouchpadSimulator } from "@/widgets/touchpad-simulator";
import { TrainerHeader } from "@/widgets/trainer-header";
import { TypingSimulator } from "@/widgets/typing-simulator";
import { WindowsSimulator } from "@/widgets/windows-simulator";

export function SandboxPage() {
  const navigate = useNavigate();

  const activeTopic = useSessionStore((s) => s.activeTopic);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const examMode = useSessionStore((s) => s.examMode);
  const virtualModifiers = useSessionStore((s) => s.virtualModifiers);
  const timerRunning = useSessionStore((s) => s.timerRunning);
  const summaryVisible = useSessionStore((s) => s.summaryVisible);

  const ensureTimer = useSessionStore((s) => s.ensureTimer);
  const addElapsedMs = useSessionStore((s) => s.addElapsedMs);
  const completeLevel = useSessionStore((s) => s.completeLevel);
  const registerMistake = useSessionStore((s) => s.registerMistake);
  const recordTypingResult = useSessionStore((s) => s.recordTypingResult);
  const toggleWinSticky = useSessionStore((s) => s.toggleWinSticky);
  const toggleVirtualModifier = useSessionStore(
    (s) => s.toggleVirtualModifier
  );
  const clearVirtualModifiers = useSessionStore(
    (s) => s.clearVirtualModifiers
  );
  const setFullscreenLocked = useSessionStore((s) => s.setFullscreenLocked);

  const topicLevels = LEVELS_BY_TOPIC[activeTopic] ?? LEVELS_BY_TOPIC.typing;
  const currentLevel =
    topicLevels[topicIndices[activeTopic] ?? 0] ?? topicLevels[0];

  const [statusKind, setStatusKind] = useState<"idle" | "success" | "error">(
    "idle"
  );
  const [statusText, setStatusText] = useState("Выполните задачу");
  const transitionTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);

  // Редирект на экран результатов, если курс полностью завершен
  useEffect(() => {
    if (summaryVisible) {
      navigate(ROUTES.RESULTS);
    }
  }, [summaryVisible, navigate]);

  // Сброс статуса при смене уровня
  useEffect(() => {
    setStatusKind("idle");
    setStatusText(
      completedLevelIds.includes(currentLevel.id)
        ? "Пройдено ранее · можно повторить"
        : "Выполните задачу"
    );
  }, [currentLevel.id, completedLevelIds]);

  // Секундомер 100ms
  useEffect(() => {
    if (!timerRunning) return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      addElapsedMs(now - last);
      last = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [timerRunning, addElapsedMs]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
    };
  }, []);

  const handleMistake = useCallback(
    (reason: string) => {
      registerMistake(currentLevel);
      setStatusKind("error");
      setStatusText(reason);
      if (errorTimerRef.current !== null) {
        window.clearTimeout(errorTimerRef.current);
      }
      errorTimerRef.current = window.setTimeout(() => {
        setStatusKind("idle");
        setStatusText("Выполните задачу");
      }, 900);
    },
    [currentLevel, registerMistake]
  );

  const { pressedCodes, blockContextMenu, toggleFullIntercept } =
    useKeyboardEngine({
      currentLevel,
      virtualModifiers,
      onConsumeVirtualModifiers: clearVirtualModifiers,
      onContextMenuBlocked: () =>
        handleMistake("Контекстное меню отключено. Используйте клавиатуру"),
      onFullscreenChange: setFullscreenLocked,
    });

  const handleSolved = useCallback(() => {
    if (statusKind === "success") return;
    setStatusKind("success");
    setStatusText("Выполнено");

    transitionTimerRef.current = window.setTimeout(() => {
      const { allCompleted } = completeLevel(currentLevel);
      if (allCompleted) {
        navigate(ROUTES.RESULTS);
      }
    }, 500);
  }, [statusKind, completeLevel, currentLevel, navigate]);

  return (
    <div className="min-h-screen bg-[#09090B] px-4 py-3 text-[#FAFAFA] sm:px-5 sm:pb-10">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3">
        <TrainerHeader onToggleFullscreen={toggleFullIntercept} />

        <TaskBanner
          level={currentLevel}
          totalInTopic={topicLevels.length}
          pressedCodes={pressedCodes}
          examMode={examMode}
          virtualModifiers={virtualModifiers}
          onToggleVirtualModifier={toggleVirtualModifier}
          statusKind={statusKind}
          statusText={statusText}
        />

        {activeTopic === "typing" && (
          <TypingSimulator
            level={currentLevel}
            isSolved={statusKind === "success"}
            examMode={examMode}
            pressedCodes={pressedCodes}
            onStartTimer={ensureTimer}
            onSolved={(stats) => {
              recordTypingResult(stats.chars, stats.errors, stats.timeMs);
              handleSolved();
            }}
          />
        )}

        {activeTopic === "notepad" && (
          <DualWorkspace
            level={currentLevel}
            isSolved={statusKind === "success"}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
            onContextMenuBlocked={blockContextMenu}
          />
        )}

        {activeTopic === "windows" && (
          <WindowsSimulator
            level={currentLevel}
            isSolved={statusKind === "success"}
            virtualModifiers={virtualModifiers}
            onToggleWinSticky={toggleWinSticky}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
            onMistake={handleMistake}
            onContextMenuBlocked={blockContextMenu}
          />
        )}

        {activeTopic === "browser" && (
          <BrowserSimulator
            level={currentLevel}
            isSolved={statusKind === "success"}
            virtualModifiers={virtualModifiers}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
            onContextMenuBlocked={blockContextMenu}
          />
        )}

        {activeTopic === "mouse" && (
          <MouseSimulator
            level={currentLevel}
            isSolved={statusKind === "success"}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
          />
        )}

        {activeTopic === "touchpad" && (
          <TouchpadSimulator
            level={currentLevel}
            isSolved={statusKind === "success"}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
          />
        )}
      </div>
    </div>
  );
}
