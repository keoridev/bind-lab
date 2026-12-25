import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { LEVELS_BY_TOPIC, TOPIC_META, isLabTopic, useLevelContentVersion, UPCOMING_TOPICS } from "@/entities/level";
import { formatRecordTime, useSessionStore } from "@/entities/session";
import { useKeyboardEngine } from "@/features/keyboard-engine";
import { KeycapMascot, resolveMascotState } from "@/features/mascot";
import { ROUTES } from "@/shared/config";
import { isNewYearSeason, useKidsMode } from "@/shared/lib";
import { Confetti, PageLoader } from "@/shared/ui";
import { ToyIcon } from "@/widgets/christmas-tree";
import { LabBar } from "@/widgets/lab-bar";
import { TaskBanner } from "@/widgets/task-banner";
import { LazyDevStub } from "@/widgets/lazy-dev-stub";
import {
  LevelSidebar,
  LevelGarland,
  SettingsDrawer,
  TrainerHeader,
} from "@/widgets/trainer-header";

// Симуляторы грузятся лениво: на экране всегда только один модуль
const TypingSimulator = lazy(() =>
  import("@/widgets/typing-simulator").then((m) => ({
    default: m.TypingSimulator,
  })),
);
const DualWorkspace = lazy(() =>
  import("@/widgets/dual-workspace").then((m) => ({
    default: m.DualWorkspace,
  })),
);
const WindowsSimulator = lazy(() =>
  import("@/widgets/windows-simulator").then((m) => ({
    default: m.WindowsSimulator,
  })),
);
const BrowserSimulator = lazy(() =>
  import("@/widgets/browser-simulator").then((m) => ({
    default: m.BrowserSimulator,
  })),
);
const MouseSimulator = lazy(() =>
  import("@/widgets/mouse-simulator").then((m) => ({
    default: m.MouseSimulator,
  })),
);
const FixCodeSimulator = lazy(() =>
  import("@/widgets/fix-code-simulator").then((m) => ({
    default: m.FixCodeSimulator,
  })),
);
const CodeTypingLab = lazy(() =>
  import("@/widgets/code-typing-lab").then((m) => ({
    default: m.CodeTypingLab,
  })),
);
const TouchpadSimulator = lazy(() =>
  import("@/widgets/touchpad-simulator").then((m) => ({
    default: m.TouchpadSimulator,
  })),
);

/** Через сколько секунд бездействия секундомер встаёт на паузу. */
const IDLE_PAUSE_MS = 15_000;
/** Левая панель с уровнями скрыта — запоминаем выбор между визитами. */
const LEVELS_HIDDEN_KEY = "bindlab-levels-hidden";

function readLevelsHidden(): boolean {
  try {
    return localStorage.getItem(LEVELS_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeLevelsHidden(hidden: boolean): void {
  try {
    localStorage.setItem(LEVELS_HIDDEN_KEY, hidden ? "1" : "0");
  } catch {
    // без сохранения выбор живёт до перезагрузки
  }
}

export function SandboxPage() {
  const navigate = useNavigate();

  const { kidsMode, variant } = useKidsMode();
  const switchTopic = useSessionStore((s) => s.switchTopic);
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const labSection = useSessionStore((s) => s.labSection);
  const setLabSection = useSessionStore((s) => s.setLabSection);
  const typingMode = useSessionStore((s) => s.typingMode);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const combo = useSessionStore((s) => s.combo);
  const examMode = useSessionStore((s) => s.examMode);
  const mascotEnabled = useSessionStore((s) => s.mascotEnabled);
  const virtualModifiers = useSessionStore((s) => s.virtualModifiers);
  const timerRunning = useSessionStore((s) => s.timerRunning);
  const summaryVisible = useSessionStore((s) => s.summaryVisible);

  const ensureTimer = useSessionStore((s) => s.ensureTimer);
  const stopTimer = useSessionStore((s) => s.stopTimer);
  const addElapsedMs = useSessionStore((s) => s.addElapsedMs);
  const completeLevel = useSessionStore((s) => s.completeLevel);
  const saveLevelTime = useSessionStore((s) => s.saveLevelTime);
  const levelRecords = useSessionStore((s) => s.levelRecords);
  const openLesson = useSessionStore((s) => s.openLesson);
  const registerMistake = useSessionStore((s) => s.registerMistake);
  const recordTypingResult = useSessionStore((s) => s.recordTypingResult);
  const toggleWinSticky = useSessionStore((s) => s.toggleWinSticky);
  const toggleVirtualModifier = useSessionStore((s) => s.toggleVirtualModifier);
  const clearVirtualModifiers = useSessionStore((s) => s.clearVirtualModifiers);
  const setFullscreenLocked = useSessionStore((s) => s.setFullscreenLocked);
  const goToLevel = useSessionStore((s) => s.goToLevel);
  const openHome = useSessionStore((s) => s.openHome);

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  // Повышаем при «Сбросить»: модуль уровня монтируется заново и начинается с чистого состояния
  const [resetNonce, setResetNonce] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [levelsHidden, setLevelsHidden] = useState(readLevelsHidden);
  const toggleLevels = () => {
    setLevelsHidden(!levelsHidden);
    writeLevelsHidden(!levelsHidden);
  };
  const [speedTestOpen, setSpeedTestOpen] = useState(false);

  const inLab = isLabTopic(activeTopic);
  // Уровни из админки пришли или поменялись — перерисовываем список и открытое задание
  const contentVersion = useLevelContentVersion();
  // «Код / Языки» — отдельный мини-эксперимент без уровней: сайдбар, баннер и прогресс скрыты
  const levelless = inLab && labSection === "languages";
  /** Разделы, которые пока не готовы: вместо уровней — мемная заглушка с маскотом. */
  const underConstruction = !levelless && UPCOMING_TOPICS.includes(activeTopic);
  const hideLevels = levelless || underConstruction;
  /** Тест скорости открыт: задание урока к нему не относится, баннер прячем. */
  const inSpeedTest =
    speedTestOpen && activeTopic === "typing" && typingMode !== "inspector";

  const topicLevels = LEVELS_BY_TOPIC[activeTopic] ?? LEVELS_BY_TOPIC.typing;
  const rawIdx = topicIndices[activeTopic] ?? 0;

  // В модуле «Печать» гарантируем, что текущий уровень всегда соответствует выбранному режиму
  const effectiveIdx = (() => {
    if (activeTopic !== "typing" || typingMode === "inspector") return rawIdx;
    const candidate = topicLevels[rawIdx];
    if (candidate?.typingTrack === typingMode) return rawIdx;
    const firstInTrack = topicLevels.findIndex(
      (l) => l.typingTrack === typingMode,
    );
    return firstInTrack >= 0 ? firstInTrack : 0;
  })();

  const currentLevel = topicLevels[effectiveIdx] ?? topicLevels[0];

  // Границы навигации «Назад / Далее» в пределах активного курса
  const trackEntries =
    activeTopic === "typing" && typingMode !== "inspector"
      ? topicLevels
          .map((level, globalIdx) => ({ level, globalIdx }))
          .filter((e) => e.level.typingTrack === typingMode)
      : topicLevels.map((level, globalIdx) => ({ level, globalIdx }));
  const trackPos = Math.max(
    0,
    trackEntries.findIndex((e) => e.globalIdx === effectiveIdx),
  );
  const canPrevLevel = trackPos > 0;
  const canNextLevel = trackPos < trackEntries.length - 1;
  const displayOrder = trackPos + 1;
  const displayTotal = trackEntries.length;

  const [statusKind, setStatusKind] = useState<"idle" | "success" | "error">(
    "idle",
  );
  const [statusText, setStatusText] = useState("Выполни задачу");
  const [isIdleHint, setIsIdleHint] = useState(false);
  const transitionTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const idleHintTimerRef = useRef<number | null>(null);

  // В детском режиме лаборатория («Тест») скрыта: возвращаем ребёнка в «Печать»
  useEffect(() => {
    if (kidsMode && isLabTopic(activeTopic)) switchTopic("typing");
  }, [kidsMode, activeTopic, switchTopic]);

  // Горячие клавиши: Alt + P — предыдущий уровень, Alt + N — следующий.
  // Ловим в фазе перехвата, чтобы движок клавиатуры не засчитал нажатие как ошибку.
  const prevGlobalIdx = canPrevLevel ? trackEntries[trackPos - 1].globalIdx : null;
  const nextGlobalIdx = canNextLevel ? trackEntries[trackPos + 1].globalIdx : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat) return;
      const target = prevGlobalIdx !== null && e.code === "KeyP"
        ? prevGlobalIdx
        : nextGlobalIdx !== null && e.code === "KeyN"
          ? nextGlobalIdx
          : null;
      if (e.code !== "KeyP" && e.code !== "KeyN") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (target !== null) goToLevel(target);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [prevGlobalIdx, nextGlobalIdx, goToLevel]);

  // Новый уровень начинается сверху, с задания
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [currentLevel.id]);

  // Время уровня: от открытия (или сброса) до правильного ответа
  const attemptStartRef = useRef(0);
  const restartAttempt = useCallback(() => {
    attemptStartRef.current = performance.now();
  }, []);
  useEffect(restartAttempt, [restartAttempt, currentLevel.id, resetNonce, inSpeedTest]);

  const handleResetLevel = useCallback(() => {
    setResetNonce((n) => n + 1);
    setStatusKind("idle");
    setStatusText("Выполни задачу");
  }, []);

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
    setIsIdleHint(false);
    setStatusText(
      completedLevelIds.includes(currentLevel.id)
        ? "Уже пройдено, можно повторить"
        : "Выполни задачу",
    );
  }

  // Через 10 секунд бездействия на уровне маскот мягко предлагает подсказку
  useEffect(() => {
    if (statusKind !== "idle") return;
    if (idleHintTimerRef.current !== null) {
      window.clearTimeout(idleHintTimerRef.current);
    }
    idleHintTimerRef.current = window.setTimeout(() => {
      setIsIdleHint(true);
    }, 10_000);
    return () => {
      if (idleHintTimerRef.current !== null) {
        window.clearTimeout(idleHintTimerRef.current);
      }
    };
  }, [currentLevel.id, statusKind]);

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
    window.addEventListener("wheel", onActivity, {
      capture: true,
      passive: true,
    });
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
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [stopTimer]);

  const onLesson = activeTopic !== "typing" || !(speedTestOpen || typingMode === "inspector");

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
      addElapsedMs(now - last, onLesson);
      last = now;
    }, 100);
    return () => window.clearInterval(id);
  }, [timerRunning, addElapsedMs, stopTimer, onLesson]);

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
        setStatusText("Выполни задачу");
      }, 900);
    },
    [currentLevel, registerMistake],
  );

  const { pressedCodes, blockContextMenu, toggleFullIntercept } =
    useKeyboardEngine({
      currentLevel,
      virtualModifiers,
      onConsumeVirtualModifiers: clearVirtualModifiers,
      onContextMenuBlocked: () =>
        handleMistake("Контекстное меню отключено. Используй клавиатуру"),
      onFullscreenChange: setFullscreenLocked,
    });

  const handleSolved = useCallback((timeMs?: number) => {
    if (statusKind === "success") return;
    const result = timeMs === undefined ? null : saveLevelTime(currentLevel.id, timeMs);
    setStatusKind("success");
    setStatusText("Выполнено");

    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      const firstTime = !completedLevelIds.includes(currentLevel.id);
      const { allCompleted } = completeLevel(currentLevel);
      if (firstTime && !isLabTopic(currentLevel.topic) && isNewYearSeason()) {
        toast("Новая игрушка на ёлке!", {
          id: "new-toy",
          // Внизу оно закрыло бы клавиатуру
          position: "top-right",
          icon: <ToyIcon topic={currentLevel.topic} className="h-7 w-7" />,
          description: result ? `Твоё время: ${formatRecordTime(result.timeMs)}` : undefined,
          duration: 3000,
          action: { label: "Посмотреть", onClick: openHome },
        });
      } else if (!firstTime && result) {
        const { topic } = currentLevel;
        const index = LEVELS_BY_TOPIC[topic].findIndex((l) => l.id === currentLevel.id);
        const time = formatRecordTime(result.timeMs);
        const before = result.previousMs === null ? null : formatRecordTime(result.previousMs);
        toast(
          before === null
            ? `Первый рекорд: ${time}`
            : result.isRecord
              ? `Новый рекорд: ${time}!`
              : `Твоё время: ${time}`,
          {
            id: "level-record",
            position: "top-right",
            icon: result.isRecord ? <Trophy className="h-5 w-5 text-warning" /> : undefined,
            description:
              before === null
                ? "Попробуй пройти ещё быстрее."
                : result.isRecord
                  ? `Раньше было ${before}.`
                  : time === before
                    ? "Столько же, сколько в рекорде."
                    : `Рекорд пока ${before}.`,
            duration: 5000,
            // В «Коде» остаётся решённый код: там начинают заново кнопкой «Сбросить задачу»
            action:
              topic === "fixcode"
                ? undefined
                : {
                    label: "Ещё раз",
                    onClick: () => {
                      openLesson(topic, index);
                      handleResetLevel();
                    },
                  },
          },
        );
      }
      if (allCompleted) {
        navigate(ROUTES.RESULTS);
      }
    }, 500);
  }, [statusKind, saveLevelTime, completeLevel, completedLevelIds, currentLevel, navigate, openHome, openLesson, handleResetLevel]);

  const handleSolvedNow = useCallback(
    () => handleSolved(performance.now() - attemptStartRef.current),
    [handleSolved],
  );

  const hasVirtualMod =
    virtualModifiers.ctrl ||
    virtualModifiers.shift ||
    virtualModifiers.alt ||
    virtualModifiers.meta;

  const mascotState = resolveMascotState({
    statusKind,
    combo,
    examMode,
    isIdleHint,
    hasVirtualMod,
    levelId: currentLevel.id,
    kids: variant === "kids",
    teen: variant === "teen",
  });

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg-primary text-text-primary">
      {kidsMode && statusKind === "success" && (
        <Confetti key={currentLevel.id} />
      )}
      <TrainerHeader
        onToggleFullscreen={toggleFullIntercept}
        onOpenLevels={() => setMobileSidebarOpen(true)}
        settingsOpen={settingsOpen}
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
      />
      {!hideLevels && (
        <LevelGarland
          done={trackEntries.map((e) => completedLevelIds.includes(e.level.id))}
          current={trackPos}
        />
      )}

      <div className="flex min-h-0 flex-1">
        {!hideLevels && (
          <LevelSidebar
            collapsed={levelsHidden}
            onToggleCollapsed={toggleLevels}
            onSelectLevel={() => setSpeedTestOpen(false)}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
            footer={
              mascotEnabled ? (
                <KeycapMascot
                  mood={mascotState.mood}
                  phrase={mascotState.phrase}
                />
              ) : undefined
            }
          />
        )}

        <div ref={scrollRef} className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          {inLab && <LabBar section={labSection} onChange={setLabSection} />}

          {underConstruction && (
            <main className="flex-1">
              <LazyDevStub
                key={activeTopic}
                sectionTitle={TOPIC_META[activeTopic].title}
                usefulLabel="Пока потренируюсь в Печати"
                onGoUseful={() => switchTopic("typing")}
              />
            </main>
          )}

          {levelless && (
            <main className="mx-auto w-full max-w-[1160px] flex-1 p-3 sm:p-4">
              <Suspense fallback={<PageLoader label="Загружаем модуль…" />}>
                <CodeTypingLab />
              </Suspense>
            </main>
          )}

          {!hideLevels &&
            !inSpeedTest &&
            !(activeTopic === "typing" && typingMode === "inspector") && (
              <TaskBanner
                level={{ ...currentLevel, order: displayOrder }}
                totalInTopic={displayTotal}
                pressedCodes={pressedCodes}
                examMode={examMode}
                virtualModifiers={virtualModifiers}
                onToggleVirtualModifier={toggleVirtualModifier}
                statusKind={statusKind}
                statusText={statusText}
                canPrev={canPrevLevel}
                canNext={canNextLevel}
                recordLabel={
                  levelRecords[currentLevel.id] !== undefined
                    ? formatRecordTime(levelRecords[currentLevel.id])
                    : undefined
                }
                onResetLevel={
                  activeTopic === "fixcode" ? undefined : handleResetLevel
                }
                onPrevLevel={() => {
                  if (canPrevLevel) {
                    goToLevel(trackEntries[trackPos - 1].globalIdx);
                  }
                }}
                onNextLevel={() => {
                  if (canNextLevel) {
                    goToLevel(trackEntries[trackPos + 1].globalIdx);
                  }
                }}
              />
            )}

          {!hideLevels && (
            <main className="mx-auto w-full max-w-[1160px] flex-1 p-3 sm:p-4">
              <Suspense
                key={`${resetNonce}:${contentVersion}`}
                fallback={<PageLoader label="Загружаем модуль…" />}
              >
                {activeTopic === "typing" && (
                  <TypingSimulator
                    level={currentLevel}
                    isSolved={statusKind === "success"}
                    examMode={examMode}
                    pressedCodes={pressedCodes}
                    speedTest={speedTestOpen}
                    onSpeedTestChange={setSpeedTestOpen}
                    onStartTimer={ensureTimer}
                    onSolved={(stats) => {
                      recordTypingResult(
                        stats.chars,
                        stats.errors,
                        stats.timeMs,
                      );
                      handleSolvedNow();
                    }}
                    onRestart={restartAttempt}
                  />
                )}

                {activeTopic === "notepad" && (
                  <DualWorkspace
                    level={currentLevel}
                    isSolved={statusKind === "success"}
                    onStartTimer={ensureTimer}
                    onSolved={handleSolvedNow}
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
                    onSolved={handleSolvedNow}
                    onMistake={handleMistake}
                    onContextMenuBlocked={blockContextMenu}
                  />
                )}

                {activeTopic === "browser" && (
                  <BrowserSimulator
                    level={currentLevel}
                    isSolved={statusKind === "success"}
                    virtualModifiers={virtualModifiers}
                    onToggleVirtualCtrl={() => toggleVirtualModifier("ctrl")}
                    onStartTimer={ensureTimer}
                    onSolved={handleSolvedNow}
                    onContextMenuBlocked={blockContextMenu}
                  />
                )}

                {activeTopic === "mouse" && (
                  <MouseSimulator
                    level={currentLevel}
                    isSolved={statusKind === "success"}
                    onStartTimer={ensureTimer}
                    onSolved={handleSolvedNow}
                  />
                )}

                {activeTopic === "touchpad" && (
                  <TouchpadSimulator
                    level={currentLevel}
                    isSolved={statusKind === "success"}
                    onStartTimer={ensureTimer}
                    onSolved={handleSolvedNow}
                  />
                )}

                {activeTopic === "fixcode" && (
                  <FixCodeSimulator
                    level={currentLevel}
                    isSolved={statusKind === "success"}
                    solvedBefore={completedLevelIds.includes(currentLevel.id)}
                    examMode={examMode}
                    onStartTimer={ensureTimer}
                    onSolved={handleSolved}
                    onMistake={handleMistake}
                  />
                )}
              </Suspense>
            </main>
          )}
        </div>

        <SettingsDrawer
          docked
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          onToggleFullscreen={toggleFullIntercept}
        />
      </div>
    </div>
  );
}
