import { CheckCircle2, RotateCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { ShareResultPanel } from "@/features/share-result";
import { ROUTES } from "@/shared/config";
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

  const avgSpeed = (elapsedMs / 1000 / TOTAL_ALL_LEVELS).toFixed(1);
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
    <div className="min-h-screen bg-bg-primary px-4 py-4 text-text-primary sm:px-5 sm:pb-12">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3.5">
        <TrainerHeader />

        <section className="flex flex-col gap-5 rounded-[14px] border border-border-subtle bg-bg-card shadow-card p-6">
          <div>
            <span className="inline-block rounded-md border border-accent/30 bg-accent/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent-pale">
              {completedLevelIds.length >= TOTAL_ALL_LEVELS
                ? "Курс полностью пройден"
                : `Пройдено ${completedLevelIds.length}/${TOTAL_ALL_LEVELS}`}
            </span>
            <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-text-primary">
              {completedLevelIds.length >= TOTAL_ALL_LEVELS
                ? `Итоговая статистика по ${TOPIC_ORDER.length} модулям`
                : "Промежуточный результат"}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {completedLevelIds.length >= TOTAL_ALL_LEVELS
                ? `Вы освоили все ${TOTAL_ALL_LEVELS} сценариев: Печать, Блокнот, Windows, Браузер, Мышь и Тачпад.`
                : "Поделитесь результатом с группой или продолжайте обучение."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-border-subtle bg-bg-primary p-4">
              <span className="text-xs text-text-secondary">Общее время</span>
              <div className="mt-1 font-mono text-xl font-bold text-text-primary">
                {formatTimeMs(elapsedMs)}
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary p-4">
              <span className="text-xs text-text-secondary">Макс. комбо</span>
              <div className="mt-1 font-mono text-xl font-bold text-success">
                x{maxCombo}
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary p-4">
              <span className="text-xs text-text-secondary">Скорость печати</span>
              <div className="mt-1 font-mono text-xl font-bold text-accent-soft">
                {avgTypingCpm} Зн/мин
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary p-4">
              <span className="text-xs text-text-secondary">Точность печати</span>
              <div className="mt-1 font-mono text-xl font-bold text-success">
                {typingAccuracy}%
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary p-4">
              <span className="text-xs text-text-secondary">Темп курса</span>
              <div className="mt-1 font-mono text-xl font-bold text-text-primary">
                {avgSpeed} сек/ур.
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-primary p-4">
              <span className="text-xs text-text-secondary">Всего ошибок</span>
              <div className="mt-1 font-mono text-xl font-bold text-text-primary">
                {totalErrors}
              </div>
            </div>
          </div>

          {/* Прогресс по каждому из 6 модулей */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {TOPIC_ORDER.map((topicKey) => {
              const levels = LEVELS_BY_TOPIC[topicKey];
              const done = levels.filter((l) =>
                completedLevelIds.includes(l.id)
              ).length;
              return (
                <div
                  key={topicKey}
                  className="rounded-xl border border-border-subtle bg-bg-primary px-3.5 py-3"
                >
                  <span className="text-xs text-text-secondary">
                    {TOPIC_META[topicKey].title}
                  </span>
                  <div className="mt-1 font-mono text-lg font-bold text-text-primary">
                    {done}/{levels.length}
                  </div>
                </div>
              );
            })}
          </div>

          {mistakesList.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-success/40 bg-success/10 px-4 py-3 text-sm text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {completedLevelIds.length >= TOTAL_ALL_LEVELS
                  ? `Ошибок нет. Все ${TOTAL_ALL_LEVELS} уровней пройдены идеально.`
                  : "Ошибок пока нет."}
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {mistakesList.map((item) => (
                <div
                  key={`${item.combo}-${item.title}`}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-primary px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded border border-border-subtle bg-bg-card px-2 py-0.5 font-mono text-xs text-accent-pale">
                      {item.combo}
                    </span>
                    <span className="text-text-primary">{item.title}</span>
                  </div>
                  <span className="font-mono text-xs text-error">
                    Ошибок: {item.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          <ShareResultPanel />

          <div>
            <Button
              size="md"
              variant="primary"
              onClick={handleRestart}
              startContent={<RotateCcw className="h-4 w-4" />}
              className="bg-accent font-medium text-text-primary hover:bg-accent-hover"
            >
              Запустить новый раунд
            </Button>
            {completedLevelIds.length < TOTAL_ALL_LEVELS && (
              <Button
                size="md"
                className="ml-2"
                onClick={() => navigate(ROUTES.SANDBOX)}
              >
                Продолжить обучение
              </Button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
