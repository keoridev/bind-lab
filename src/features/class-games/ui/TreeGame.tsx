import { useEffect, useMemo, useRef, useState } from "react";
import { generateRoundWords } from "@/features/word-duel";
import { cn, soundSynth, treeSlots } from "@/shared/lib";
import { TreeDrawing } from "@/shared/ui";
import { seedFor } from "../model/random";
import { typedPrefix, wrongLayout } from "../model/typed";
import type { GameProps } from "./gameProps";
import { Say, WORD_INPUT } from "./parts";

const MAX_TOYS = 110;
const COLORS = ["var(--toy-red)", "var(--toy-gold)", "var(--toy-white)"];

/** Общая ёлка: чем больше класс, тем больше слов на одну игрушку рисунка. */
export function ClassTree({ toys, goal, className }: { toys: number; goal: number; className?: string }) {
  const count = Math.min(goal, MAX_TOYS);
  const slots = useMemo(() => treeSlots(Math.max(count, 60)), [count]);
  // Мало мест — игрушки крупнее
  const size = count <= 24 ? 1.5 : count <= 60 ? 1.2 : 1;
  const hung = Math.min(count, Math.floor((toys / goal) * count));
  return (
    <TreeDrawing label={`Ёлка: игрушек ${toys} из ${goal}`} full={toys >= goal} className={className}>
      {slots.slice(0, hung).map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) scale(${size})`}>
          <g className={i === hung - 1 ? "toy-new" : undefined} stroke="var(--toy-line)" strokeWidth="0.9">
            <rect x="-2" y="-12" width="4" height="4" fill="var(--toy-gold)" />
            <circle r="9" fill={COLORS[i % 3]} />
            <path d="M-8.4 -2 Q0 3 8.4 -2 V2 Q0 7 -8.4 2Z" fill={COLORS[(i + 2) % 3]} stroke="none" />
          </g>
        </g>
      ))}
    </TreeDrawing>
  );
}

export function TreeGame({ seed, playerId, saved, onProgress, toys, goal }: GameProps<null> & { toys: number; goal: number }) {
  const words = useMemo(() => generateRoundWords("words", 300, seedFor(seed, playerId)), [seed, playerId]);
  const [index, setIndex] = useState(saved?.score ?? 0);
  const [typed, setTyped] = useState("");
  const [wrong, setWrong] = useState(0);
  const [layout, setLayout] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), []);
  const word = words[index % words.length];

  const change = (raw: string) => {
    // После слова привычно жмут пробел: это не ошибка
    const text = raw.replace(/\s/g, "");
    const good = typedPrefix(word, text);
    setLayout(wrongLayout(text));
    if (good.length < text.length) {
      setWrong((n) => n + 1);
      soundSynth.playError();
    }
    if (good.length === word.length) {
      soundSynth.playPop(index % 10);
      setTyped("");
      setIndex(index + 1);
      onProgress(index + 1, null);
    } else setTyped(good);
  };

  return (
    <div className="grid items-center gap-5 md:grid-cols-2">
      <div className="flex flex-col items-center gap-1 md:order-2">
        <ClassTree toys={toys} goal={goal} className="mx-auto max-h-[24vh] md:max-h-[48vh]" />
        <p className="text-lg font-bold tabular-nums">
          Игрушек: {toys} из {goal}
        </p>
      </div>
      <div className="flex flex-col gap-3 text-center">
        <p className="text-lg text-text-secondary">Напечатай слово</p>
        <p key={wrong} className={cn("text-5xl leading-tight font-extrabold break-words", wrong > 0 && "fall-wrong")} data-testid="tree-word">
          <span className="text-success underline decoration-2 underline-offset-8">{word.slice(0, typed.length)}</span>
          {word.slice(typed.length)}
        </p>
        <input
          ref={inputRef}
          type="text"
          value={typed}
          aria-label="Печатай слово сюда"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => change(e.target.value)}
          className={WORD_INPUT}
        />
        <Say tone={layout ? "bad" : "plain"}>
          {layout ? "Переключи клавиатуру на русский язык" : `Дальше: ${words[(index + 1) % words.length]}`}
        </Say>
        <p className="text-lg">
          Твоих игрушек: <strong className="tabular-nums">{index}</strong>
        </p>
      </div>
    </div>
  );
}
