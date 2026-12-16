import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import {
  CaptureModeBanner,
  needsCaptureMode,
  useKeyboardEngine,
} from "@/features/keyboard-engine";
import { syncModuleResult } from "@/features/group-sync";
import { useSystemKeyboard } from "@/features/system-keyboard";
import { ROUTES } from "@/shared/config";
import { PageLoader } from "@/shared/ui";
import { TaskBanner } from "@/widgets/task-banner";
import { TrainerHeader } from "@/widgets/trainer-header";

// Симуляторы грузятся лениво: на экране всегда только один модуль
const TypingSimulator = lazy(() =>
  import("@/widgets/typing-simulator").then((m) => ({
    default: m.TypingSimulator,
  }))
);
const DualWorkspace = lazy(() =>
  import("@/widgets/dual-workspace").then((m) => ({
    default: m.DualWorkspace,
  }))
);
const WindowsSimulator = lazy(() =>
  import("@/widgets/windows-simulator").then((m) => ({
    default: m.WindowsSimulator,
  }))
);
const BrowserSimulator = lazy(() =>
  import("@/widgets/browser-simulator").then((m) => ({
    default: m.BrowserSimulator,
  }))
);
const MouseSimulator = lazy(() =>
  import("@/widgets/mouse-simulator").then((m) => ({
    default: m.MouseSimulator,
  }))
);
const TouchpadSimulator = lazy(() =>
  import("@/widgets/touchpad-simulator").then((m) => ({
    default: m.TouchpadSimulator,
  }))
);


const CAPTURE_HINT_KEY = "bindlab-capture-hint-dismissed";

/** Через сколько секунд бездействия секундомер встаёт на паузу. */
const IDLE_PAUSE_MS = 15_000;
export function SandboxPage() {
  const navigate = useNavigate();

  const activeTopic = useSessionStore((s) => s.activeTopic);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const examMode = useSessionStore((s) => s.examMode);
  const virtualModifiers = useSessionStore((s) => s.virtualModifiers);
  const timerRunning = useSessionStore((s) => s.timerRunning);
  const summaryVisible = useSessionStore((s) => s.summaryVisible);
  const typingView = useSessionStore((s) => s.typingView);
  const needsOnboarding = useSessionStore(
    (s) =>
      s.trackId === null &&
      !s.onboardingSkipped &&
      s.groupCode === null &&
      s.completedLevelIds.length === 0
  );

  const ensureTimer = useSessionStore((s) => s.ensureTimer);
  const stopTimer = useSessionStore((s) => s.stopTimer);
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

  // Подсказку про режим тренажёра можно закрыть: помним выбор до конца сессии вкладки
  const [captureHintDismissed, setCaptureHintDismissed] = useState(
    () => sessionStorage.getItem(CAPTURE_HINT_KEY) === "1"
  );
  const dismissCaptureHint = useCallback(() => {
    setCaptureHintDismissed(true);
    try {
      sessionStorage.setItem(CAPTURE_HINT_KEY, "1");
    } catch {
      // без хранилища подсказка вернётся после перезагрузки
    }
  }, []);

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

  // Сброс статуса при смене уровня — прямо во время рендера, без лишнего прохода эффекта
  const [statusLevelId, setStatusLevelId] = useState<string | null>(null);
  if (statusLevelId !== currentLevel.id) {
    setStatusLevelId(currentLevel.id);
    setStatusKind("idle");
    setStatusText(
      completedLevelIds.includes(currentLevel.id)
        ? "Пройдено ранее · можно повторить"
        : "Выполните задачу"
    );
  }

  // Любое действие в тренажёре запускает секундомер (или снимает с паузы).
  // Клики по шапке и по самому таймеру не считаются.
  const lastActivityRef = useRef(0);
  useEffect(() => {
    const onActivity = (e: Event) => {
      const target = e.target;
      if (
        e.type !== "keydown" &&
        target instanceof Element &&
        target.closest("[data-timer-ignore]")
      ) {
        return;
      }
      lastActivityRef.current = performance.now();
      ensureTimer();
    };
    window.addEventListener("keydown", onActivity, true);
    window.addEventListener("pointerdown", onActivity, true);
    window.addEventListener("wheel", onActivity, { capture: true, passive: true });
    return () => {
      window.removeEventListener("keydown", onActivity, true);
      window.removeEventListener("pointerdown", onActivity, true);
      window.removeEventListener("wheel", onActivity, true);
    };
  }, [ensureTimer]);

  // Ушли со вкладки — пауза
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopTimer();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () =>
      document.removeEventListener("visibilitychange", onVisibility);
  }, [stopTimer]);

  // Секундомер 100ms; пауза, если ничего не нажимали IDLE_PAUSE_MS
  useEffect(() => {
    if (!timerRunning) return;
    let last = performance.now();
    lastActivityRef.current = last;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (now - lastActivityRef.current > IDLE_PAUSE_MS) {
        stopTimer();
        return;
      }
      addElapsedMs(now - last);
      last = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [timerRunning, addElapsedMs, stopTimer]);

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

  const { pressedCodes, blockContextMenu, toggleFullIntercept, keysCaptured } =
    useKeyboardEngine({
      currentLevel,
      virtualModifiers,
      onConsumeVirtualModifiers: clearVirtualModifiers,
      onContextMenuBlocked: () =>
        handleMistake("Контекстное меню отключено. Используйте клавиатуру"),
      onFullscreenChange: setFullscreenLocked,
    });

  // Настольная версия (Tauri, Windows): вместо полноэкранного режима браузера — системный хук
  const systemKeyboard = useSystemKeyboard({ enabled: false });
  const desktopCapture = systemKeyboard.available;
  const shortcutsCaptured = desktopCapture ? systemKeyboard.status.enabled : keysCaptured;
  const enableCapture = desktopCapture
    ? () => void systemKeyboard.setEnabled(true)
    : toggleFullIntercept;

  const handleSolved = useCallback(() => {
    if (statusKind === "success") return;
    setStatusKind("success");
    setStatusText("Выполнено");

    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      const { allCompleted, trackCompleted } = completeLevel(currentLevel);
      syncModuleResult(currentLevel.topic);
      if (trackCompleted) {
        navigate(ROUTES.TRACK_DONE);
        return;
      }
      if (allCompleted) {
        navigate(ROUTES.RESULTS);
      }
    }, 500);
  }, [statusKind, completeLevel, currentLevel, navigate]);

  // Первый визит без выбора: сначала стартовый экран (его можно пропустить)
  if (needsOnboarding) return <Navigate to={ROUTES.HOME} replace />;

  return (
    <div className="min-h-screen bg-bg-primary px-4 py-3 text-text-primary sm:px-5 sm:pb-10">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3">
        <TrainerHeader onToggleFullscreen={toggleFullIntercept} />

        {/* Режимы «Устройство клавиатуры» и «Что за клавиша?» без задания уровня */}
        {(activeTopic !== "typing" || typingView === "blind") && (
          <TaskBanner
            key={currentLevel.id}
            level={currentLevel}
            totalInTopic={topicLevels.length}
            pressedCodes={pressedCodes}
            examMode={examMode}
            virtualModifiers={virtualModifiers}
            onToggleVirtualModifier={toggleVirtualModifier}
            statusKind={statusKind}
            statusText={statusText}
          />
        )}

        {!shortcutsCaptured && !captureHintDismissed && needsCaptureMode(currentLevel) && (
          <CaptureModeBanner
            desktop={desktopCapture}
            onEnable={enableCapture}
            onDismiss={dismissCaptureHint}
          />
        )}

        <Suspense fallback={<PageLoader label="Загружаем модуль…" />}>
        {activeTopic === "typing" && (
          <TypingSimulator
            key={currentLevel.id}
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
            key={currentLevel.id}
            level={currentLevel}
            isSolved={statusKind === "success"}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
            onContextMenuBlocked={blockContextMenu}
          />
        )}

        {activeTopic === "windows" && (
          <WindowsSimulator
            key={currentLevel.id}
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
            key={currentLevel.id}
            level={currentLevel}
            isSolved={statusKind === "success"}
            virtualModifiers={virtualModifiers}
            onToggleVirtualCtrl={() => toggleVirtualModifier("ctrl")}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
            onContextMenuBlocked={blockContextMenu}
          />
        )}

        {activeTopic === "mouse" && (
          <MouseSimulator
            key={currentLevel.id}
            level={currentLevel}
            isSolved={statusKind === "success"}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
          />
        )}

        {activeTopic === "touchpad" && (
          <TouchpadSimulator
            key={currentLevel.id}
            level={currentLevel}
            isSolved={statusKind === "success"}
            onStartTimer={ensureTimer}
            onSolved={handleSolved}
          />
        )}
        </Suspense>
      </div>
    </div>
  );
}
