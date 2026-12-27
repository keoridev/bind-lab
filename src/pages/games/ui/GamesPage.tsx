import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ClassGames, isClassGame } from "@/features/class-games";
import { FallingWordsGame } from "@/features/falling-words";
import { ClassChainGame, WordChainGame } from "@/features/word-chain";
import { WordRaceGame } from "@/features/word-duel";
import { claimPlayerId } from "@/shared/lib";
import { TrainerHeader } from "@/widgets/trainer-header";
import { GamesHub } from "./GamesHub";

const ROOM_GAMES = ["chain", "party", "race", "fall", "class"] as const;
type GameId = (typeof ROOM_GAMES)[number];

/** null — выбирают игру. По старой ссылке ?room=XXXX без названия игры открываем гонку. */
function gameOf(params: URLSearchParams): GameId | null {
  const param = params.get("game");
  if (isClassGame(param)) return "class";
  if (param === "class" && !params.get("room")) return null;
  return ROOM_GAMES.find((g) => g === param) ?? (params.get("room") ? "race" : null);
}

export function GamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const active = gameOf(searchParams);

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

  // Карточка могла быть в самом низу списка, а новая страница начинается сверху
  const place = searchParams.toString();
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, [place]);

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
        {active !== null && !searchParams.get("room") && (
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-start rounded-lg px-2 text-lg font-bold hover:bg-surface-hover"
          >
            <ArrowLeft className="h-5 w-5" /> Все игры
          </button>
        )}

        {ready && active === null && (
          <GamesHub
            onPick={(game) => setSearchParams({ game })}
            onEnter={(game, room) => {
              setTarget(room);
              setSearchParams({ game, room });
            }}
          />
        )}
        {ready && active === "class" && <ClassGames key={visit} />}
        {ready && active === "chain" && <WordChainGame key={visit} />}
        {ready && active === "party" && <ClassChainGame key={visit} />}
        {ready && active === "race" && <WordRaceGame key={visit} />}
        {active === "fall" && <FallingWordsGame />}
      </main>
    </div>
  );
}
