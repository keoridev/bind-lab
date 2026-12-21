import { Gauge, Link2 } from "lucide-react";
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

  // Если пришли по старой ссылке ?room=XXXX без game, открываем гонку; иначе по умолчанию «Цепочка слов»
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

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {/* Аккуратный переключатель двух игр */}
        <div
          role="tablist"
          aria-label="Выбор игры"
          className="mx-auto grid w-full max-w-md grid-cols-2 gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeGame === "chain"}
            onClick={() => switchGame("chain")}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all",
              activeGame === "chain"
                ? "bg-bg-card text-text-primary shadow-card"
                : "text-text-secondary hover:text-text-primary"
            )}
          >
            <Link2 className="h-4 w-4 shrink-0" />
            <span className="truncate">Цепочка слов</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeGame === "race"}
            onClick={() => switchGame("race")}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-all",
              activeGame === "race"
                ? "bg-bg-card text-text-primary shadow-card"
                : "text-text-secondary hover:text-text-primary"
            )}
          >
            <Gauge className="h-4 w-4 shrink-0" />
            <span className="truncate">Гонка печати</span>
          </button>
        </div>

        {/* Контент выбранной игры */}
        {activeGame === "chain" ? <WordChainGame /> : <WordRaceGame />}
      </main>
    </div>
  );
}
