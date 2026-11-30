import { Button } from "@heroui/react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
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
    <div className="min-h-screen bg-[#09090B] px-4 py-4 text-[#FAFAFA] sm:px-5 sm:pb-12">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3.5">
        <TrainerHeader />

        <section className="flex flex-col gap-5 rounded-[14px] border border-[#27272A] bg-[#18181B] p-6">
          <div>
            <span className="inline-block rounded-md border border-[#6366F1]/30 bg-[#6366F1]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#C7D2FE]">
              Курс полностью пройден
            </span>
            <h2 className="mt-2.5 text-xl font-semibold tracking-tight text-[#FAFAFA]">
              Итоговая статистика по {TOPIC_ORDER.length} модулям
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Вы освоили все {TOTAL_ALL_LEVELS} сценариев: Печать, Блокнот,
              Windows, Браузер, Мышь и Тачпад.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Общее время</span>
              <div className="mt-1 font-mono text-xl font-bold text-[#FAFAFA]">
                {formatTimeMs(elapsedMs)}
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Макс. комбо</span>
              <div className="mt-1 font-mono text-xl font-bold text-[#10B981]">
                x{maxCombo}
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Скорость печати</span>
              <div className="mt-1 font-mono text-xl font-bold text-[#818CF8]">
                {avgTypingCpm} Зн/мин
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Точность печати</span>
              <div className="mt-1 font-mono text-xl font-bold text-[#10B981]">
                {typingAccuracy}%
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Темп курса</span>
              <div className="mt-1 font-mono text-xl font-bold text-[#FAFAFA]">
                {avgSpeed} сек/ур.
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Всего ошибок</span>
              <div className="mt-1 font-mono text-xl font-bold text-[#FAFAFA]">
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
                  className="rounded-xl border border-[#27272A] bg-[#09090B] px-3.5 py-3"
                >
                  <span className="text-xs text-[#A1A1AA]">
                    {TOPIC_META[topicKey].title}
                  </span>
                  <div className="mt-1 font-mono text-lg font-bold text-[#FAFAFA]">
                    {done}/{levels.length}
                  </div>
                </div>
              );
            })}
          </div>

          {mistakesList.length === 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-3 text-sm text-[#10B981]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Ошибок нет. Все {TOTAL_ALL_LEVELS} уровней пройдены идеально.
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {mistakesList.map((item) => (
                <div
                  key={`${item.combo}-${item.title}`}
                  className="flex items-center justify-between rounded-xl border border-[#27272A] bg-[#09090B] px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="rounded border border-[#27272A] bg-[#18181B] px-2 py-0.5 font-mono text-xs text-[#C7D2FE]">
                      {item.combo}
                    </span>
                    <span className="text-[#FAFAFA]">{item.title}</span>
                  </div>
                  <span className="font-mono text-xs text-[#F43F5E]">
                    Ошибок: {item.count}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div>
            <Button
              size="md"
              onPress={handleRestart}
              startContent={<RotateCcw className="h-4 w-4" />}
              className="bg-[#6366F1] font-medium text-[#FAFAFA] hover:bg-[#5558E6]"
            >
              Запустить новый раунд
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
