import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Mouse,
  RotateCcw,
  Sun,
  Timer,
  Touchpad,
  Type,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  LEVELS_BY_TOPIC,
  TOPIC_COLOR_CLASSES,
  TOPIC_META,
  TOPIC_ORDER,
  type TopicKey,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { cn, useTheme } from "@/shared/lib";

interface TrainerHeaderProps {
  onToggleFullscreen?: () => void;
}

function formatTimeMs(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

const TOPIC_ICONS: Record<TopicKey, typeof FileText> = {
  typing: Type,
  notepad: FileText,
  windows: LayoutGrid,
  browser: Globe,
  mouse: Mouse,
  touchpad: Touchpad,
};

export function TrainerHeader({ onToggleFullscreen }: TrainerHeaderProps) {
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const elapsedMs = useSessionStore((s) => s.elapsedMs);
  const timerRunning = useSessionStore((s) => s.timerRunning);
  const combo = useSessionStore((s) => s.combo);
  const examMode = useSessionStore((s) => s.examMode);
  const soundEnabled = useSessionStore((s) => s.soundEnabled);
  const isFullscreenLocked = useSessionStore((s) => s.isFullscreenLocked);

  const switchTopic = useSessionStore((s) => s.switchTopic);
  const goToLevel = useSessionStore((s) => s.goToLevel);
  const toggleExamMode = useSessionStore((s) => s.toggleExamMode);
  const toggleSound = useSessionStore((s) => s.toggleSound);
  const resetAllProgress = useSessionStore((s) => s.resetAllProgress);
  const stopTimer = useSessionStore((s) => s.stopTimer);
  const { theme, toggleTheme } = useTheme();

  const currentLevels = LEVELS_BY_TOPIC[activeTopic] ?? LEVELS_BY_TOPIC.typing;
  const currentIdx = topicIndices[activeTopic] ?? 0;
  const topicDoneCount = currentLevels.filter((l) =>
    completedLevelIds.includes(l.id)
  ).length;
  const progressPercent = Math.round(
    (topicDoneCount / currentLevels.length) * 100
  );

  const isFirst = currentIdx <= 0;
  const isLast = currentIdx >= currentLevels.length - 1;

  return (
    <header data-timer-ignore className="overflow-hidden rounded-[14px] border border-border-subtle bg-bg-card shadow-card">
      <div className="flex flex-col gap-2.5 px-3.5 py-2.5">
        {/* Строка 1: Логотип + Табы модулей + Таймер/Комбо + Иконки действий */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-accent/35 bg-accent/15 text-accent">
                <Keyboard className="h-3.5 w-3.5" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-text-primary">
                BindLab
              </span>
            </div>

            <div className="inline-flex flex-wrap gap-0.5 rounded-lg border border-border-subtle bg-bg-primary p-0.5">
              {TOPIC_ORDER.map((topicKey) => {
                const Icon = TOPIC_ICONS[topicKey] ?? Keyboard;
                const isActive = topicKey === activeTopic;

                return (
                  <button
                    key={topicKey}
                    type="button"
                    onClick={() => switchTopic(topicKey)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                      isActive
                        ? cn("text-text-primary", TOPIC_COLOR_CLASSES[topicKey].bg)
                        : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon
                      className={cn("h-3.5 w-3.5", TOPIC_COLOR_CLASSES[topicKey].text)}
                    />
                    <span>{TOPIC_META[topicKey].title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={timerRunning ? stopTimer : undefined}
              disabled={!timerRunning}
              title={
                timerRunning
                  ? "Поставить на паузу"
                  : "Пауза. Таймер пойдёт, когда продолжите задание"
              }
              aria-label={timerRunning ? "Пауза таймера" : "Таймер на паузе"}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-primary px-2.5 text-xs transition-colors",
                timerRunning
                  ? "hover:border-border-strong"
                  : "cursor-default"
              )}
            >
              {timerRunning ? (
                <Pause className="h-3.5 w-3.5 text-success" />
              ) : (
                <Timer className="h-3.5 w-3.5 text-text-secondary" />
              )}
              <strong className="font-mono text-xs font-semibold text-text-primary">
                {formatTimeMs(elapsedMs)}
              </strong>
              {!timerRunning && elapsedMs > 0 && (
                <span className="text-[11px] text-text-muted">пауза</span>
              )}
            </button>

            <div className="inline-flex h-7 items-center gap-1 rounded-lg border border-border-subtle bg-bg-primary px-2 text-xs">
              <Zap className="h-3.5 w-3.5 text-success" />
              <strong className="font-mono text-xs font-semibold text-success">
                x{combo}
              </strong>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? "Выключить звук" : "Включить звук"}
              aria-label="Звук"
              aria-pressed={soundEnabled}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface-hover text-text-primary transition-colors hover:border-border-strong"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-success" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-text-secondary" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
              aria-label="Тёмная тема"
              aria-pressed={theme === "dark"}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface-hover text-text-primary transition-colors hover:border-border-strong"
            >
              {theme === "dark" ? (
                <Moon className="h-3.5 w-3.5 text-accent-soft" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-warning" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleExamMode}
              title={examMode ? "Показать подсказку" : "Скрыть подсказку"}
              aria-label="Скрыть подсказку"
              aria-pressed={examMode}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors",
                examMode
                  ? "border-accent/50 bg-accent/15 text-accent-faint"
                  : "border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong"
              )}
            >
              {examMode ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
            </button>

            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                title={isFullscreenLocked ? "Выйти из режима тренажёра (или зажми Esc)" : "Режим тренажёра: все клавиши работают здесь"}
                aria-label="Режим тренажёра"
                aria-pressed={isFullscreenLocked}
                className={cn(
                  "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors",
                  isFullscreenLocked
                    ? "border-success/50 bg-success/15 text-success"
                    : "border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong"
                )}
              >
                {isFullscreenLocked ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={resetAllProgress}
              title="Сбросить прогресс"
              aria-label="Сброс"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle bg-surface-hover text-text-primary transition-colors hover:border-border-strong"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Строка 2: Полноценная пагинация уровней + индикатор прогресса модуля */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle/80 pt-2">
          <div className="flex flex-1 flex-wrap items-center justify-center gap-1.5 sm:justify-start">
            <button
              type="button"
              disabled={isFirst}
              onClick={() => goToLevel(currentIdx - 1)}
              title="Предыдущий уровень"
              aria-label="Предыдущий уровень"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-border-subtle bg-surface-hover px-2 text-xs font-medium text-text-primary transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Назад</span>
            </button>

            <div className="flex flex-wrap items-center gap-1">
              {currentLevels.map((lvl, idx) => {
                const isCurrent = idx === currentIdx;
                const isDone = completedLevelIds.includes(lvl.id);

                return (
                  <button
                    key={lvl.id}
                    type="button"
                    title={`${idx + 1}. ${lvl.title}`}
                    aria-label={`${idx + 1}. ${lvl.title}`}
                    onClick={() => goToLevel(idx)}
                    className={cn(
                      "h-7 min-w-7 rounded-lg border px-2 font-mono text-xs font-semibold transition-all",
                      isCurrent &&
                        "border-accent bg-accent text-white shadow-[0_0_12px_color-mix(in_oklab,var(--bl-accent)_45%,transparent)]",
                      !isCurrent &&
                        isDone &&
                        "border-success/50 bg-success/15 text-success hover:bg-success/25",
                      !isCurrent &&
                        !isDone &&
                        "border-border-subtle bg-bg-primary text-text-secondary hover:border-border-strong hover:text-text-primary"
                    )}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={isLast}
              onClick={() => goToLevel(currentIdx + 1)}
              title="Следующий / Пропустить уровень"
              aria-label="Следующий уровень"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-border-subtle bg-surface-hover px-2 text-xs font-medium text-text-primary transition-colors hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-35"
            >
              <span className="hidden md:inline">Далее</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="shrink-0 font-mono text-xs text-text-secondary">
            Пройдено{" "}
            <strong className="text-text-primary">{topicDoneCount}</strong> из{" "}
            <strong className="text-text-primary">{currentLevels.length}</strong>
          </span>
        </div>
      </div>

      {/* Тонкая сплошная линия прогресса 3px на всю ширину шапки */}
      <div className="h-[3px] w-full bg-bg-primary">
        <div
          style={{ width: `${progressPercent}%` }}
          className="h-full bg-gradient-to-r from-accent to-success transition-all duration-300"
        />
      </div>
    </header>
  );
}
