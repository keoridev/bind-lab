import { useEffect, useMemo, useRef, useState } from "react";
import { cn, soundSynth } from "@/shared/lib";
import { shuffledBy } from "../model/random";
import { sameWord, wrongLayout } from "../model/typed";
import { TYPOS } from "../model/typos";
import type { GameProps } from "./gameProps";
import { PLAIN_BUTTON, Say, WORD_INPUT } from "./parts";

export function TypoGame({ seed, saved, onProgress }: GameProps<{ index: number }>) {
  const list = useMemo(() => shuffledBy(TYPOS, seed), [seed]);
  const [index, setIndex] = useState(saved?.data.index ?? 0);
  const [score, setScore] = useState(saved?.score ?? 0);
  const [text, setText] = useState("");
  const [shake, setShake] = useState(0);
  const [say, setSay] = useState<{ text: string; tone: "good" | "bad" | "plain" } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);
  const [wrong, right] = list[index % list.length];

  const next = (points: number) => {
    setText("");
    setIndex(index + 1);
    setScore(score + points);
    onProgress(score + points, { index: index + 1 });
    inputRef.current?.focus({ preventScroll: true });
  };

  const change = (value: string) => {
    setText(value);
    if (wrongLayout(value)) {
      setSay({ text: "Переключи клавиатуру на русский язык", tone: "bad" });
    } else if (sameWord(value, right)) {
      soundSynth.playPop(score % 10);
      setSay({ text: `Верно: ${right}`, tone: "good" });
      next(1);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 text-center">
      <p className="text-lg text-text-secondary">Тут ошибка. Напечатай правильно</p>
      <p key={shake} className={cn("text-5xl leading-tight font-extrabold break-words", shake > 0 && "fall-wrong")} data-testid="typo-word">
        {wrong}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          setShake(shake + 1);
          setSay({ text: "Ещё есть ошибка", tone: "bad" });
          soundSynth.playError();
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={text}
          aria-label="Напечатай слово без ошибки"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => change(e.target.value)}
          className={WORD_INPUT}
        />
      </form>
      <Say tone={say?.tone}>{say?.text}</Say>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg">
          Исправлено: <strong className="tabular-nums">{score}</strong>
        </p>
        <button
          type="button"
          onClick={() => {
            setSay({ text: `Правильно: ${right}`, tone: "plain" });
            next(0);
          }}
          className={PLAIN_BUTTON}
        >
          Пропустить
        </button>
      </div>
    </div>
  );
}
