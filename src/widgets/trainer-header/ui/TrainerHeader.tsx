import {
  Eye,
  EyeOff,
  FileText,
  Globe,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  RotateCcw,
  Timer,
  Touchpad,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
  type TopicKey,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib";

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
  notepad: FileText,
  windows: LayoutGrid,
  browser: Globe,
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

  const currentLevels = LEVELS_BY_TOPIC[activeTopic];
  const currentIdx = topicIndices[activeTopic];
  const topicDoneCount = currentLevels.filter((l) =>
    completedLevelIds.includes(l.id)
  ).length;
  const progressPercent = Math.round(
    (topicDoneCount / currentLevels.length) * 100
  );

  return (
    <header className="flex flex-col gap-2 rounded-[14px] border border-[#27272A] bg-[#18181B] px-4 py-2.5">
      {/* Строка 1: Логотип + Модули + Таймер/Combo + Сервисные кнопки */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#6366F1]/35 bg-[#6366F1]/15 text-[#6366F1]">
              <Keyboard className="h-3.5 w-3.5" />
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#FAFAFA]">
              BindLab
            </span>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-lg border border-[#27272A] bg-[#09090B] p-0.5">
            {TOPIC_ORDER.map((topicKey) => {
              const Icon = TOPIC_ICONS[topicKey];
              const levels = LEVELS_BY_TOPIC[topicKey];
              const doneCount = levels.filter((l) =>
                completedLevelIds.includes(l.id)
              ).length;
              const isActive = topicKey === activeTopic;

              return (
                <button
                  key={topicKey}
                  type="button"
                  onClick={() => switchTopic(topicKey)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-[#202025] text-[#FAFAFA]"
                      : "text-[#A1A1AA] hover:text-[#FAFAFA]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{TOPIC_META[topicKey].title}</span>
                  <span
                    className={cn(
                      "font-mono text-[10.5px]",
                      isActive ? "text-[#6366F1]" : "text-[#71717A]"
                    )}
                  >
                    {doneCount}/{levels.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Крупный таймер */}
          <div className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 text-xs text-[#A1A1AA]">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                timerRunning
                  ? "bg-[#10B981] shadow-[0_0_8px_#10B981]"
                  : "bg-[#71717A]"
              )}
            />
            <Timer className="h-3.5 w-3.5" />
            <strong className="font-mono text-sm font-semibold text-[#FAFAFA]">
              {formatTimeMs(elapsedMs)}
            </strong>
          </div>

          <div className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#27272A] bg-[#09090B] px-2 text-xs">
            <Zap className="h-3.5 w-3.5 text-[#10B981]" />
            <strong className="font-mono text-xs font-semibold text-[#10B981]">
              x{combo}
            </strong>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? "Выключить звук" : "Включить звук"}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#27272A] bg-[#202025] px-2.5 text-xs font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46]"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#10B981]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#A1A1AA]" />
            )}
            <span className="hidden sm:inline">Звук</span>
          </button>

          <button
            type="button"
            onClick={toggleExamMode}
            title={examMode ? "Показать подсказку" : "Скрыть подсказку"}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors",
              examMode
                ? "border-[#6366F1]/50 bg-[#6366F1]/15 text-[#E0E7FF]"
                : "border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
            )}
          >
            {examMode ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Подсказка</span>
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title="Полный перехват клавиш (Fullscreen)"
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors",
                isFullscreenLocked
                  ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#D1FAE5]"
                  : "border-[#27272A] bg-[#202025] text-[#FAFAFA] hover:border-[#3F3F46]"
              )}
            >
              {isFullscreenLocked ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">Fullscreen</span>
            </button>
          )}

          <button
            type="button"
            onClick={resetAllProgress}
            title="Сбросить весь прогресс"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#27272A] bg-[#202025] px-2.5 text-xs font-medium text-[#FAFAFA] transition-colors hover:border-[#3F3F46]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Сброс</span>
          </button>
        </div>
      </div>

      {/* Строка 2: Крупный прогресс-бар и компактные точки уровней */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#27272A] bg-[#09090B]">
            <div
              style={{ width: `${progressPercent}%` }}
              className="h-full bg-gradient-to-r from-[#6366F1] to-[#10B981] transition-all duration-300"
            />
          </div>
          <span className="shrink-0 font-mono text-xs font-semibold text-[#FAFAFA]">
            {currentIdx + 1}/{currentLevels.length} · Всего{" "}
            {completedLevelIds.length}/{TOTAL_ALL_LEVELS}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {currentLevels.map((lvl, idx) => {
            const isCurrent = idx === currentIdx;
            const isDone = completedLevelIds.includes(lvl.id);

            return (
              <button
                key={lvl.id}
                type="button"
                title={lvl.title}
                onClick={() => goToLevel(idx)}
                className={cn(
                  "h-5 min-w-[24px] rounded border px-1 font-mono text-[10.5px] transition-colors",
                  isCurrent &&
                    "border-[#6366F1] bg-[#6366F1]/15 text-[#FAFAFA]",
                  !isCurrent &&
                    isDone &&
                    "border-[#10B981]/45 bg-[#10B981]/10 text-[#10B981]",
                  !isCurrent &&
                    !isDone &&
                    "border-[#27272A] bg-[#09090B] text-[#71717A] hover:border-[#3F3F46] hover:text-[#FAFAFA]"
                )}
              >
                {String(idx + 1).padStart(2, "0")}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
