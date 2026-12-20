import { useMemo } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  FileText,
  Flame,
  Gauge,
  Keyboard,
  LayoutGrid,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  LEVELS_BY_TOPIC,
  TOPIC_COLOR_CLASSES,
  TOPIC_META,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
  countMainCompleted,
} from "@/entities/level";
import {
  computeAchievements,
  computeStreakStats,
  useSessionStore,
  type AchievementIconKey,
} from "@/entities/session";
import { AuthSection } from "@/features/auth";
import { AdminLink } from "./AdminLink";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import { TrainerHeader } from "@/widgets/trainer-header";

const ACHIEVEMENT_ICONS: Record<AchievementIconKey, typeof Trophy> = {
  spark: Sparkles,
  flame: Flame,
  target: Target,
  gauge: Gauge,
  keyboard: Keyboard,
  file: FileText,
  windows: LayoutGrid,
  trophy: Trophy,
};

export function ProfilePage() {
  const navigate = useNavigate();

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

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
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

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />

      <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Навигация назад к тренажёру */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.HOME)}
              className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Вернуться к тренажёру</span>
            </button>
            <h1 className="text-xl font-bold tracking-tight text-text-primary">
              Профиль ученика
            </h1>
            <p className="mt-0.5 text-sm text-text-secondary">
              Твоя серия занятий, прогресс по модулям, рекорды и достижения.
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5">
            <Flame
              className={cn(
                "h-5 w-5",
                streak.currentStreak > 0 ? "text-warning" : "text-text-faint"
              )}
            />
            <div>
              <div className="font-mono text-base font-bold leading-none text-text-primary tabular-nums">
                {streak.currentStreak} дн.
              </div>
              <div className="mt-0.5 text-[11px] text-text-muted">
                {streak.practicedToday
                  ? "Сегодня засчитано"
                  : "Сделай 1 урок сегодня"}
              </div>
            </div>
          </div>
        </div>

        {/* Верхний ряд: Аккаунт (Supabase) + Календарь стрика */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.35fr]">
          {/* Облачный аккаунт */}
          <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-card p-4">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Аккаунт и облако
            </span>
            <AuthSection />
            <AdminLink />

            <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2">
                <span className="text-[11px] text-text-muted">Лучший стрик</span>
                <div className="mt-0.5 font-mono text-base font-bold text-text-primary">
                  {streak.bestStreak} дн.
                </div>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2">
                <span className="text-[11px] text-text-muted">Всего дней</span>
                <div className="mt-0.5 font-mono text-base font-bold text-text-primary">
                  {streak.totalActiveDays}
                </div>
              </div>
            </div>
          </div>

          {/* Календарь активности за последние 28 дней */}
          <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-card p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                <Calendar className="h-3.5 w-3.5" />
                Календарь занятий (28 дней)
              </span>
              <span className="text-xs text-text-secondary">
                {streak.practicedToday
                  ? "Сегодня ты уже занимался"
                  : "Пройди урок, чтобы зажечь день"}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {streak.last28Days.map((day) => {
                const dayNum = Number(day.date.slice(8, 10));
                return (
                  <div
                    key={day.date}
                    title={`${day.date}${day.active ? " · Занятие выполнено" : " · Без занятий"}`}
                    data-active={day.active}
                    className={cn(
                      "kids-day flex h-9 flex-col items-center justify-center rounded-lg border font-mono text-xs transition-colors",
                      day.active
                        ? "border-success/50 bg-success/15 font-bold text-success"
                        : "border-border-subtle bg-bg-elevated text-text-muted",
                      day.isToday && "ring-2 ring-text-primary/40"
                    )}
                  >
                    <span>{dayNum}</span>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2">
                <span className="text-[11px] text-text-muted">Рекорд скорости</span>
                <div className="mt-0.5 font-mono text-base font-bold text-text-primary">
                  {peakCpm} <span className="text-[11px] font-normal text-text-muted">зн/м</span>
                </div>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2">
                <span className="text-[11px] text-text-muted">Точность</span>
                <div className="mt-0.5 font-mono text-base font-bold text-success">
                  {accuracy}%
                </div>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2">
                <span className="text-[11px] text-text-muted">Макс. комбо</span>
                <div className="mt-0.5 font-mono text-base font-bold text-text-primary">
                  x{maxCombo}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Прогресс по всем 6 модулям */}
        <section className="rounded-xl border border-border-subtle bg-bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Прогресс по модулям
            </span>
            <span className="font-mono text-xs text-text-secondary">
              {countMainCompleted(completedLevelIds)} / {TOTAL_ALL_LEVELS} уровней
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {TOPIC_ORDER.map((topicKey) => {
              const levels = LEVELS_BY_TOPIC[topicKey];
              const done = levels.filter((l) =>
                completedLevelIds.includes(l.id)
              ).length;
              const pct = Math.round((done / levels.length) * 100);
              const color = TOPIC_COLOR_CLASSES[topicKey];

              return (
                <div
                  key={topicKey}
                  className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cn("h-2 w-2 rounded-full", color.dot)}
                    />
                    <span className="text-xs font-semibold text-text-primary">
                      {TOPIC_META[topicKey].title}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-base font-bold text-text-primary">
                    {done}/{levels.length}
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
                    <div
                      style={{ width: `${pct}%` }}
                      className={cn(
                        "h-full rounded-full transition-all",
                        pct >= 100 ? "bg-success" : color.dot
                      )}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Достижения */}
        <section className="rounded-xl border border-border-subtle bg-bg-card p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Достижения
            </span>
            <span className="font-mono text-xs text-text-secondary">
              Открыто {unlockedCount} из {achievements.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {achievements.map((item) => {
              const Icon = ACHIEVEMENT_ICONS[item.icon];
              return (
                <div
                  key={item.id}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-3 transition-colors",
                    item.unlocked
                      ? "border-success/40 bg-success/[0.06]"
                      : "border-border-subtle bg-bg-elevated/70 opacity-75"
                  )}
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                      item.unlocked
                        ? "border-success/40 bg-success/15 text-success"
                        : "border-border-subtle bg-bg-card text-text-muted"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-text-primary">
                        {item.title}
                      </span>
                      {item.unlocked ? (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-semibold text-success">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                          Получено
                        </span>
                      ) : (
                        <span className="shrink-0 font-mono text-[10.5px] text-text-muted">
                          {item.progressText}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
