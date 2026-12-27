import { type ComponentType, useCallback, useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { cn, soundSynth, useTypeAnywhere } from "@/shared/lib";
import type { ClassRound } from "../model/classRoom";
import { CLASS_GAME_META, type ClassGameId } from "../model/games";
import { readRound, writeRound } from "../model/roundSave";
import type { GameProps } from "./gameProps";
import { KeysGame } from "./KeysGame";
import { SnowGame } from "./SnowGame";
import { SnowmanGame } from "./SnowmanGame";
import { ClassTree, TreeGame } from "./TreeGame";
import { TypoGame } from "./TypoGame";
import { WordsGame } from "./WordsGame";

/** Что игра сохранила, то ей и вернётся: вид данных знает только она сама. */
const GAMES = {
  words: WordsGame,
  snow: SnowGame,
  typo: TypoGame,
  keys: KeysGame,
  snowman: SnowmanGame,
} as unknown as Record<Exclude<ClassGameId, "tree">, ComponentType<GameProps<unknown>>>;

interface RoundViewProps {
  game: ClassGameId;
  round: ClassRound;
  playerId: string;
  /** Учитель смотрит и не играет. */
  watching: boolean;
  /** Игрушек у всех вместе: нужно только ёлке. */
  total: number;
  onScore: (score: number) => void;
}

/** Идёт раунд: отсчёт, часы и сама игра. Когда время вышло, его убирает тот, кто показал. */
export function RoundView({ game, round, playerId, watching, total, onScore }: RoundViewProps) {
  const meta = CLASS_GAME_META[game];
  const saveKey = `${round.id}:${playerId}`;
  const [saved] = useState(() => readRound<unknown>(saveKey));
  const [now, setNow] = useState(() => Date.now());
  const rootRef = useRef<HTMLDivElement>(null);
  useTypeAnywhere(rootRef, !watching);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    rootRef.current?.scrollIntoView({ block: "start" });
  }, []);

  // Вернулся после обрыва: напоминаем комнате свой счёт
  const scoreRef = useRef(onScore);
  useEffect(() => {
    scoreRef.current = onScore;
  });
  useEffect(() => {
    if (saved && !watching) scoreRef.current(saved.score);
  }, [saved, watching]);

  const progress = useCallback(
    (score: number, data: unknown) => {
      writeRound(saveKey, score, data);
      scoreRef.current(score);
    },
    [saveKey],
  );

  const before = Math.ceil((round.startedAtMs - now) / 1000);
  useEffect(() => {
    if (before > 0) soundSynth.playTick();
  }, [before]);
  const left = Math.max(0, Math.ceil((round.startedAtMs + meta.seconds * 1000 - now) / 1000));

  if (before > 0) {
    return (
      <div ref={rootRef} className="flex scroll-mt-40 flex-col items-center gap-3 py-10 text-center sm:scroll-mt-18">
        <h1 className="text-3xl font-extrabold">{meta.title}</h1>
        <p className="text-xl text-text-secondary">{meta.short}</p>
        <p key={before} className="toy-new text-[9rem] leading-none font-extrabold text-accent-soft tabular-nums" role="timer">
          {before}
        </p>
      </div>
    );
  }

  const Game = game === "tree" ? null : GAMES[game];
  const props = { seed: round.seed, playerId, saved, onProgress: progress };
  return (
    <div ref={rootRef} className="flex scroll-mt-40 flex-col gap-4 sm:scroll-mt-18">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{meta.title}</h1>
        <span
          className={cn("inline-flex items-center gap-2 text-3xl font-extrabold tabular-nums", left <= 10 && "text-accent-soft")}
          aria-label={`Осталось секунд: ${left}`}
          role="timer"
        >
          <Timer className="h-7 w-7" aria-hidden="true" />
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-border-subtle" aria-hidden="true">
        <div
          className="h-full origin-left bg-accent transition-transform duration-200 ease-linear"
          style={{ transform: `scaleX(${Math.max(0, (round.startedAtMs + meta.seconds * 1000 - now) / (meta.seconds * 1000))})` }}
        />
      </div>
      {watching ? (
        game === "tree" ? (
          <div className="text-center">
            <ClassTree toys={total} goal={round.goal} className="mx-auto max-h-[56vh]" />
            <p className="mt-2 text-3xl font-extrabold tabular-nums">
              Игрушек: {total} из {round.goal}
            </p>
          </div>
        ) : (
          <p className="py-4 text-center text-xl text-text-secondary">{meta.short}. Счёт класса ниже.</p>
        )
      ) : Game ? (
        <Game {...props} />
      ) : (
        <TreeGame {...(props as GameProps<null>)} toys={total} goal={round.goal} />
      )}
    </div>
  );
}
