import { CloudRain, Gauge, Link2, type LucideIcon, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FallingWordsGame } from "@/features/falling-words";
import { ClassChainGame, WordChainGame } from "@/features/word-chain";
import { ReturnToRoom, WordRaceGame } from "@/features/word-duel";
import { claimPlayerId, cn } from "@/shared/lib";
import { TrainerHeader } from "@/widgets/trainer-header";

type GameId = "chain" | "party" | "race" | "fall";

const GAMES: readonly { id: GameId; title: string; who: string; icon: LucideIcon }[] = [
  { id: "chain", title: "Цепочка слов", who: "компанией или с ботом", icon: Link2 },
  { id: "party", title: "Цепочка классом", who: "на вылет, до 30 человек", icon: Users },
  { id: "race", title: "Гонка печати", who: "все вместе или команды", icon: Gauge },
  { id: "fall", title: "Падающие слова", who: "можно одному", icon: CloudRain },
];

export function GamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("game");
  // По старой ссылке ?room=XXXX без названия игры открываем гонку
  const active: GameId =
    GAMES.find((g) => g.id === param)?.id ?? (searchParams.get("room") ? "race" : "chain");

  // Номер игрока нужен до входа в комнату: по нему она узнаёт вернувшегося
  const [ready, setReady] = useState(false);
  // Игра открывается заново только тогда, когда комната уже в адресе: оттуда она её и читает
  const [visit, setVisit] = useState(0);
  const [target, setTarget] = useState<string | null>(null);
  if (target !== null && searchParams.get("room") === target) {
    setTarget(null);
    setVisit(visit + 1);
  }
  useEffect(() => {
    let alive = true;
    void claimPlayerId().then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        <div
          role="tablist"
          aria-label="Выбор игры"
          className="grid w-full grid-cols-2 gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1 md:grid-cols-4"
        >
          {GAMES.map(({ id, title, who, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active === id}
              onClick={() => {
                if (id !== active) setSearchParams({ game: id });
              }}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col items-center rounded-lg px-2 py-2 text-center",
                active === id ? "bg-bg-card text-text-primary shadow-card" : "text-text-secondary hover:text-text-primary",
              )}
            >
              <span className="inline-flex items-center gap-1.5 text-[15px] leading-tight font-bold">
                <Icon className="hidden h-4 w-4 shrink-0 sm:block" />
                {title}
              </span>
              <span className="mt-0.5 text-[13px] leading-tight">{who}</span>
            </button>
          ))}
        </div>

        {ready && !searchParams.get("room") && (
          <ReturnToRoom
            onReturn={(game, room) => {
              setTarget(room);
              setSearchParams({ game, room });
            }}
          />
        )}

        {ready && active === "chain" && <WordChainGame key={visit} />}
        {ready && active === "party" && <ClassChainGame key={visit} />}
        {ready && active === "race" && <WordRaceGame key={visit} />}
        {active === "fall" && <FallingWordsGame />}
      </main>
    </div>
  );
}
