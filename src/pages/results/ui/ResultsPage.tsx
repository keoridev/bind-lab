import { CheckCircle2, RotateCcw, Trophy } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  LEVELS_BY_TOPIC,
  TOPIC_COLOR_CLASSES,
  TOPIC_META,
  COURSE_TOPICS,
  TOTAL_ALL_LEVELS,
  countMainCompleted,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import { Button } from "@/shared/ui";
import { TrainerHeader } from "@/widgets/trainer-header";

function formatTimeMs(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function ResultsPage() {
  const navigate = useNavigate();

  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const elapsedMs = useSessionStore((s) => s.elapsedMs);
  const maxCombo = useSessionStore((s) => s.maxCombo);
  const totalErrors = useSessionStore((s) => s.totalErrors);
  const mistakesMap = useSessionStore((s) => s.mistakesMap);
  const typingStats = useSessionStore((s) => s.typingStats);
  const resetAllProgress = useSessionStore((s) => s.resetAllProgress);

  const doneCount = countMainCompleted(completedLevelIds);
  const finished = doneCount >= TOTAL_ALL_LEVELS;
  const avgSpeed = (elapsedMs / 1000 / Math.max(1, doneCount)).toFixed(1);
  const avgTypingCpm =
    typingStats.totalTimeMs > 0
      ? Math.round(
          (typingStats.totalChars / (typingStats.totalTimeMs / 1000)) * 60
        )
      : 0;
  const typingAccuracy =
    typingStats.totalChars + typingStats.totalErrors > 0
      ? Math.round(
          (typingStats.totalChars /
            (typingStats.totalChars + typingStats.totalErrors)) *
            100
        )
      : 100;

  const mistakesList = Object.values(mistakesMap).sort(
    (a, b) => b.count - a.count
  );

  const handleRestart = () => {
    resetAllProgress();
    navigate(ROUTES.HOME);
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />

      <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-6 sm:px-5">
        <section className="rounded-xl border border-border-subtle bg-bg-card shadow-card">
          <div className="flex flex-col gap-5 p-6">
          <div>
            {finished && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-success/35 bg-success/12 px-2.5 py-0.5 text-sm font-semibold text-success">
                <Trophy className="h-4 w-4" />
                Курс пройден
              </span>
            )}
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-text-primary">
              {finished ? "Твои итоги" : "Курс ещё не пройден"}
            </h1>
            <p className="mt-1 text-base text-text-secondary">
              {finished
                ? `Ты прошёл все уровни: ${TOTAL_ALL_LEVELS} из ${TOTAL_ALL_LEVELS}.`
                : `Готово уровней: ${doneCount} из ${TOTAL_ALL_LEVELS}. Продолжай, и здесь появятся итоги.`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4">
              <span className="text-xs text-text-secondary">Общее время</span>
              <div className="mt-1 tabular-nums text-xl font-bold text-text-primary">
                {formatTimeMs(elapsedMs)}
              </div>
            </div>

            <div className="rounded-xl border border-success/30 bg-success/8 p-4">
              <span className="text-xs text-text-secondary">Подряд без ошибок</span>
              <div className="mt-1 tabular-nums text-xl font-bold text-success">
                x{maxCombo}
              </div>
            </div>

            <div className="rounded-xl border border-accent/25 bg-accent/8 p-4">
              <span className="text-xs text-text-secondary">Скорость печати</span>
              <div className="mt-1 tabular-nums text-xl font-bold text-accent-soft">
                {avgTypingCpm} букв/мин
              </div>
            </div>

            <div className="rounded-xl border border-success/30 bg-success/8 p-4">
              <span className="text-xs text-text-secondary">Точность печати</span>
              <div className="mt-1 tabular-nums text-xl font-bold text-success">
                {typingAccuracy}%
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4">
              <span className="text-xs text-text-secondary">Темп курса</span>
              <div className="mt-1 tabular-nums text-xl font-bold text-text-primary">
                {avgSpeed} сек/ур.
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-elevated p-4">
              <span className="text-xs text-text-secondary">Всего ошибок</span>
              <div className="mt-1 tabular-nums text-xl font-bold text-text-primary">
                {totalErrors}
              </div>
            </div>
          </div>

          {/* Прогресс по разделам курса */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {COURSE_TOPICS.map((topicKey) => {
              const levels = LEVELS_BY_TOPIC[topicKey];
              const done = levels.filter((l) =>
                completedLevelIds.includes(l.id)
              ).length;
              const pct = Math.round((done / levels.length) * 100);
              const color = TOPIC_COLOR_CLASSES[topicKey];

              return (
                <div
                  key={topicKey}
                  className={cn(
                    "rounded-xl border px-3.5 py-3",
                    color.border,
                    color.bg
                  )}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cn("h-2 w-2 rounded-full", color.dot)}
                    />
                    <span className={cn("text-xs font-semibold", color.text)}>
                      {TOPIC_META[topicKey].title}
                    </span>
                  </div>
                  <div className="mt-1 tabular-nums text-lg font-bold text-text-primary">
                    {done}/{levels.length}
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-bg-card/80">
                    <div
                      style={{ width: `${pct}%` }}
                      className={cn("h-full rounded-full", color.dot)}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {mistakesList.length === 0 ? finished && (
            <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Ни одной ошибки за весь курс!
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {mistakesList.map((item) => (
                <div
                  key={`${item.combo}-${item.title}`}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md border border-accent/25 bg-accent/10 px-2 py-0.5 tabular-nums text-xs font-semibold text-accent-soft">
                      {item.combo}
                    </span>
                    <span className="text-text-primary">{item.title}</span>
                  </div>
                  <span className="tabular-nums text-xs font-semibold text-error">
                    Ошибок: {item.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div>
            {finished ? (
              <Button
                size="lg"
                variant="primary"
                onClick={handleRestart}
                startContent={<RotateCcw className="h-5 w-5" />}
                className="font-bold"
              >
                Пройти курс заново
              </Button>
            ) : (
              <Button
                size="lg"
                variant="primary"
                onClick={() => navigate(ROUTES.HOME)}
                className="font-bold"
              >
                Продолжить курс
              </Button>
            )}
          </div>
          </div>
        </section>
      </main>
    </div>
  );
}
