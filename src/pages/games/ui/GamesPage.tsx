import { Gamepad2, Gauge, Heart, Link2 } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { WordChainGame } from "@/features/word-chain";
import { WordRaceGame } from "@/features/word-duel";
import { cn } from "@/shared/lib";
import { TrainerHeader } from "@/widgets/trainer-header";

type SelectedGame = "chain" | "race";

export function GamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const gameParam = searchParams.get("game");
  const roomParam = searchParams.get("room");

  // Если пришли по старой ссылке ?room=XXXXX без game, открываем гонку; иначе по умолчанию показываем выбор с активной вкладкой
  const activeGame: SelectedGame =
    gameParam === "race"
      ? "race"
      : gameParam === "chain"
        ? "chain"
        : roomParam
          ? "race"
          : "chain";

  const switchGame = (next: SelectedGame) => {
    if (next === activeGame) return;
    setSearchParams({ game: next });
  };

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />

      <main className="mx-auto flex w-full max-w-[960px] flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
        {/* Шапка раздела игр */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-bg-card text-accent-soft">
            <Gamepad2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-text-primary">
              Игры со словами
            </h1>
            <p className="text-xs text-text-secondary">
              Выбери режим: пошаговая игра в слова на последнюю букву или скоростная гонка печати.
            </p>
          </div>
        </div>

        {/* Чёткое разделение двух разных игр */}
        <div
          role="tablist"
          aria-label="Выбор игры"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeGame === "chain"}
            onClick={() => switchGame("chain")}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
              activeGame === "chain"
                ? "border-accent bg-accent/[0.08] shadow-card"
                : "border-border-subtle bg-bg-card hover:border-border-strong"
            )}
          >
            <div
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                activeGame === "chain"
                  ? "border-accent bg-accent text-white"
                  : "border-border-subtle bg-bg-elevated text-text-secondary"
              )}
            >
              <Link2 className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-text-primary">
                  Игра в слова (Цепочка)
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-secondary">
                  <Heart className="h-2.5 w-2.5 fill-error text-error" />3 · 5 попыток
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-text-secondary">
                По очереди на последнюю букву (К → карандаш → Ш → школа). Без повторов, выбор первой буквы и первого хода.
              </p>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeGame === "race"}
            onClick={() => switchGame("race")}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-left transition-all",
              activeGame === "race"
                ? "border-accent bg-accent/[0.08] shadow-card"
                : "border-border-subtle bg-bg-card hover:border-border-strong"
            )}
          >
            <div
              className={cn(
                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
                activeGame === "race"
                  ? "border-accent bg-accent text-white"
                  : "border-border-subtle bg-bg-elevated text-text-secondary"
              )}
            >
              <Gauge className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-text-primary">
                  Гонка печати
                </span>
                <span className="rounded-md border border-border-subtle bg-bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-secondary">
                  На скорость WPM
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-snug text-text-secondary">
                Соревнование на скорость: кто быстрее всех без ошибок напечатает общий набор слов, имён или IT-терминов.
              </p>
            </div>
          </button>
        </div>

        {/* Контент выбранной игры */}
        {activeGame === "chain" ? <WordChainGame /> : <WordRaceGame />}
      </main>
    </div>
  );
}
