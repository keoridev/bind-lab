import { useCallback, useEffect, useMemo, useState } from "react";
import { cn, soundSynth } from "@/shared/lib";
import { countLabel } from "../model/games";
import { shuffledBy } from "../model/random";
import {
  ALPHABET, guess, isOpen, MELT_STEPS, misses, nextRiddle, RIDDLES, riddleStatus, SNOWMAN_START, type SnowmanState,
} from "../model/snowman";
import { wrongLayout } from "../model/typed";
import type { GameProps } from "./gameProps";
import { Say } from "./parts";

const NEXT_MS = 1_600;
const LINE = { stroke: "var(--toy-line)", strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** С каждой ошибкой снеговик теряет что-то одно, потом тает совсем. */
function Snowman({ lost, happy }: { lost: number; happy: boolean }) {
  if (lost >= MELT_STEPS) {
    return (
      <svg viewBox="0 0 200 240" role="img" aria-label="Снеговик растаял" className="h-full w-auto">
        <path d="M18 214Q30 196 66 202T126 196 184 212Q170 230 100 230T18 214Z" fill="#cfe6f7" {...LINE} />
        <path d="M84 206l30-7-4 12z" fill="#f08a24" {...LINE} />
        <circle cx="66" cy="214" r="4" fill="#2a1012" />
        <circle cx="140" cy="212" r="4" fill="#2a1012" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 200 240"
      role="img"
      aria-label={`Снеговик, осталось ошибок: ${MELT_STEPS - lost}`}
      className={cn("h-full w-auto", happy && "toy-new")}
    >
      {lost < 3 && <path d="M52 132L16 104M16 104l-9 4M16 104l-3-11M148 132l36-28M184 104l9 4M184 104l3-11" fill="none" {...LINE} stroke="var(--tree-trunk)" strokeWidth="6" />}
      <circle cx="100" cy="182" r="46" fill="#fff" {...LINE} />
      <circle cx="100" cy="174" r="4.5" fill="#2a1012" />
      <circle cx="100" cy="194" r="4.5" fill="#2a1012" />
      {lost < 5 && (
        <>
          <circle cx="100" cy="96" r="38" fill="#fff" {...LINE} />
          <circle cx="86" cy="88" r="4.5" fill="#2a1012" />
          <circle cx="114" cy="88" r="4.5" fill="#2a1012" />
          <path d={lost < 3 ? "M84 112Q100 124 116 112" : "M86 117Q100 107 114 117"} fill="none" {...LINE} />
          {lost < 4 && <path d="M98 96l32 7-31 5z" fill="#f08a24" {...LINE} />}
        </>
      )}
      {lost < 2 && <path d="M66 126Q100 146 134 126L138 139Q100 160 62 139ZM118 144l14 30-15 4-10-30Z" fill="var(--toy-red)" {...LINE} />}
      {lost < 1 && <path d="M58 64H142V54H126V20H74V54H58Z" fill="#2a1012" {...LINE} />}
      {lost < 1 && <path d="M74 44h52v10H74z" fill="var(--toy-red)" />}
    </svg>
  );
}

export function SnowmanGame({ seed, saved, onProgress }: GameProps<SnowmanState>) {
  const list = useMemo(() => shuffledBy(RIDDLES, seed), [seed]);
  const [state, setState] = useState<SnowmanState>(saved?.data ?? SNOWMAN_START);
  const [layout, setLayout] = useState(false);
  const [word, clue] = list[state.index % list.length];
  const status = riddleStatus(word, state.letters);
  const lost = misses(word, state.letters);

  const say = useCallback(
    (letter: string) => {
      const next = guess(state, word, letter);
      if (next === state) return;
      setState(next);
      onProgress(next.solved, next);
      const now = riddleStatus(word, next.letters);
      if (now === "solved") soundSynth.playSuccess();
      else if (misses(word, next.letters) > lost) soundSynth.playError();
      else soundSynth.playPop(next.letters.length);
    },
    [state, word, lost, onProgress],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.key.length !== 1) return;
      setLayout(wrongLayout(e.key));
      say(e.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [say]);

  useEffect(() => {
    if (status === "playing") return;
    const id = window.setTimeout(() => {
      const next = nextRiddle(state);
      setState(next);
      onProgress(next.solved, next);
    }, NEXT_MS);
    return () => window.clearTimeout(id);
  }, [status, state, onProgress]);

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="flex h-[24vh] max-h-60 min-h-32 items-end">
        <Snowman lost={lost} happy={status === "solved"} />
      </div>
      <p className="text-2xl font-bold" data-testid="riddle">{clue}</p>
      <p className="flex flex-wrap justify-center gap-1.5" aria-label={`Слово из ${word.length} букв`} role="group" data-testid="riddle-word">
        {[...word].map((letter, i) => {
          const open = isOpen(word, state.letters, i);
          return (
            <span
              key={i}
              className={cn(
                "flex h-12 w-9 items-center justify-center border-b-4 text-3xl font-extrabold uppercase sm:w-11",
                open ? "border-success" : status === "melted" ? "border-error text-error" : "border-border-strong",
              )}
            >
              {open || status === "melted" ? letter : ""}
            </span>
          );
        })}
      </p>
      <Say tone={status === "solved" ? "good" : status === "melted" || layout ? "bad" : "plain"}>
        {status === "solved"
          ? "Угадано! Снеговик спасён"
          : status === "melted"
            ? "Растаял. Сейчас будет новое слово"
            : layout
              ? "Переключи клавиатуру на русский язык"
              : `Растает через ${countLabel(MELT_STEPS - lost, ["ошибку", "ошибки", "ошибок"])}`}
      </Say>
      <div className="flex max-w-xl flex-wrap justify-center gap-1.5" role="group" aria-label="Буквы">
        {ALPHABET.map((letter) => {
          const said = state.letters.includes(letter);
          return (
            <button
              key={letter}
              type="button"
              disabled={said || status !== "playing"}
              onClick={() => say(letter)}
              className={cn(
                "h-11 w-10 rounded-lg border text-xl font-bold uppercase",
                said
                  ? "border-transparent text-text-faint line-through"
                  : "cursor-pointer border-border-strong bg-bg-card hover:bg-surface-hover",
              )}
            >
              {letter}
            </button>
          );
        })}
      </div>
      <p className="text-lg">
        Угадано слов: <strong className="tabular-nums">{state.solved}</strong>
      </p>
    </div>
  );
}
