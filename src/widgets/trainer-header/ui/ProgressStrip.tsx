import { useMemo } from "react";
import { Award, ChevronRight, Flame, Gauge, Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { LEVELS_BY_TOPIC, TOTAL_ALL_LEVELS } from "@/entities/level";
import {
  computeAchievements,
  computeStreakStats,
  useSessionStore,
} from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";

/** Компактная полоса личного прогресса прямо над рабочей зоной: стрик, рекорд и ближайшая цель. */
export function ProgressStrip() {
  const navigate = useNavigate();

  const activeTopic = useSessionStore((s) => s.activeTopic);
  const typingMode = useSessionStore((s) => s.typingMode);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const activityDates = useSessionStore((s) => s.activityDates);
  const maxCombo = useSessionStore((s) => s.maxCombo);
  const typingStats = useSessionStore((s) => s.typingStats);
  const speedTestRecords = useSessionStore((s) => s.speedTestRecords);

  const streak = useMemo(
    () => computeStreakStats(activityDates),
    [activityDates]
  );

  const achievements = useMemo(
    () =>
      computeAchievements({
        completedLevelIds,
        bestStreak: streak.bestStreak,
        maxCombo,
        typingStats,
        speedTestRecords,
      }),
    [
      completedLevelIds,
      streak.bestStreak,
      maxCombo,
      typingStats,
      speedTestRecords,
    ]
  );

  const bestSpeedTestCpm = Object.values(speedTestRecords).reduce(
    (max, r) => Math.max(max, r.cpm),
    0
  );
  const peakCpm = Math.max(typingStats.bestCpm, bestSpeedTestCpm);
  const accuracy =
    typingStats.totalChars + typingStats.totalErrors > 0
      ? Math.round(
          (typingStats.totalChars /
            (typingStats.totalChars + typingStats.totalErrors)) *
            100
        )
      : 100;

  // Считаем ближайший не сданный экзамен в текущем курсе или следующую награду
  const nextMilestone = useMemo(() => {
    const doneSet = new Set(completedLevelIds);
    if (activeTopic === "typing" && typingMode !== "inspector") {
      const trackLevels = LEVELS_BY_TOPIC.typing.filter(
        (l) => l.typingTrack === typingMode
      );
      const nextExamIdx = trackLevels.findIndex(
        (l) => l.isExam && !doneSet.has(l.id)
      );
      if (nextExamIdx !== -1) {
        const remainingBefore = trackLevels
          .slice(0, nextExamIdx)
          .filter((l) => !doneSet.has(l.id)).length;
        const examTitle = trackLevels[nextExamIdx].title;
        return {
          kind: "exam" as const,
          label:
            remainingBefore === 0
              ? `Открыт ${examTitle}`
              : `До «${examTitle}»: ${remainingBefore} ур.`,
        };
      }
    }

    const nextAch = achievements.find((a) => !a.unlocked);
    if (nextAch) {
      return {
        kind: "achievement" as const,
        label: `Награда «${nextAch.title}» (${nextAch.progressText})`,
      };
    }
    return {
      kind: "achievement" as const,
      label: "Все награды получены!",
    };
  }, [activeTopic, typingMode, completedLevelIds, achievements]);

  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div
      data-timer-ignore
      className="border-b border-border-subtle bg-bg-elevated/80 px-4 py-1.5 sm:px-5"
    >
      <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Стрик дней подряд */}
          <button
            type="button"
            onClick={() => navigate(ROUTES.PROFILE)}
            className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-text-primary transition-colors hover:text-accent-soft"
          >
            <Flame
              className={cn(
                "h-3.5 w-3.5",
                streak.currentStreak > 0 ? "text-warning" : "text-text-faint"
              )}
            />
            <span className="font-mono font-semibold tabular-nums">
              {streak.currentStreak > 0
                ? `${streak.currentStreak} дн. подряд`
                : "Стрик: 0 дн."}
            </span>
          </button>

          <span aria-hidden="true" className="text-text-faint">
            ·
          </span>

          {/* Общий прогресс */}
          <span className="font-mono text-text-secondary tabular-nums">
            Пройдено{" "}
            <strong className="text-text-primary">
              {completedLevelIds.length}
            </strong>
            /{TOTAL_ALL_LEVELS}
          </span>

          <span aria-hidden="true" className="hidden text-text-faint sm:inline">
            ·
          </span>

          {/* Рекорд скорости и точности */}
          <span className="hidden items-center gap-1 font-mono text-text-secondary tabular-nums sm:inline-flex">
            <Gauge className="h-3.5 w-3.5 text-text-muted" />
            <strong className="text-text-primary">{peakCpm}</strong> зн/м ·{" "}
            <strong className="text-success">{accuracy}%</strong>
          </span>
        </div>

        {/* Ближайшая цель + переход в профиль */}
        <button
          type="button"
          onClick={() => navigate(ROUTES.PROFILE)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-text-secondary transition-colors hover:text-text-primary"
        >
          {nextMilestone.kind === "exam" ? (
            <Award className="h-3.5 w-3.5 text-warning" />
          ) : (
            <Trophy className="h-3.5 w-3.5 text-text-muted" />
          )}
          <span className="truncate max-w-[260px] sm:max-w-none">
            {nextMilestone.label}
          </span>
          <span className="hidden font-mono text-[11px] text-text-faint md:inline">
            ({unlockedCount}/{achievements.length})
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-text-faint" />
        </button>
      </div>
    </div>
  );
}
