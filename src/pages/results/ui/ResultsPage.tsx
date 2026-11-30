import { Button } from "@heroui/react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { TOTAL_ALL_LEVELS } from "@/entities/level";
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

  const elapsedMs = useSessionStore((s) => s.elapsedMs);
  const maxCombo = useSessionStore((s) => s.maxCombo);
  const totalErrors = useSessionStore((s) => s.totalErrors);
  const mistakesMap = useSessionStore((s) => s.mistakesMap);
  const resetAllProgress = useSessionStore((s) => s.resetAllProgress);

  const avgSpeed = (elapsedMs / 1000 / TOTAL_ALL_LEVELS).toFixed(1);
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
              Итоговая статистика по 4 модулям
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Вы освоили все {TOTAL_ALL_LEVELS} сценариев для Блокнота, Windows,
              Браузера и Тачпада.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Общее время</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#FAFAFA]">
                {formatTimeMs(elapsedMs)}
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Макс. комбо</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#10B981]">
                x{maxCombo}
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Средняя скорость</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#FAFAFA]">
                {avgSpeed} сек/ур.
              </div>
            </div>

            <div className="rounded-xl border border-[#27272A] bg-[#09090B] p-4">
              <span className="text-xs text-[#A1A1AA]">Всего ошибок</span>
              <div className="mt-1 font-mono text-2xl font-bold text-[#FAFAFA]">
                {totalErrors}
              </div>
            </div>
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
