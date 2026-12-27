import { useEffect, useRef, useState } from "react";
import { CornerDownLeft, Delete } from "lucide-react";
import { isKnownWord, loadExtendedRussianDictionary, normalizeChainWord } from "@/features/word-chain";
import { cn, soundSynth } from "@/shared/lib";
import { baseWord, usedTiles, wordPoints, wordProblem, wordsScore } from "../model/anagram";
import { wrongLayout } from "../model/typed";
import type { GameProps } from "./gameProps";
import { Say, WORD_INPUT } from "./parts";

export function WordsGame({ seed, saved, onProgress }: GameProps<{ found: string[] }>) {
  const base = baseWord(seed);
  const [found, setFound] = useState<string[]>(saved?.data.found ?? []);
  const [text, setText] = useState("");
  const [shake, setShake] = useState(0);
  const [say, setSay] = useState<{ text: string; tone: "good" | "bad" } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const checking = useRef(false);
  useEffect(() => {
    void loadExtendedRussianDictionary();
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  const used = usedTiles(base, normalizeChainWord(text)) ?? [];

  const submit = async () => {
    const word = normalizeChainWord(text);
    if (!word || checking.current) return;
    checking.current = true;
    await loadExtendedRussianDictionary();
    checking.current = false;
    const problem = wordProblem(base, word, found, (w) => isKnownWord(w, "nouns"));
    setText("");
    inputRef.current?.focus({ preventScroll: true });
    if (problem) {
      setSay({ text: `«${word}»: ${problem.charAt(0).toLowerCase()}${problem.slice(1)}`, tone: "bad" });
      setShake((n) => n + 1);
      soundSynth.playError();
      return;
    }
    const next = [word, ...found];
    setFound(next);
    setSay({ text: `«${word}», +${wordPoints(word)}`, tone: "good" });
    soundSynth.playPop(word.length);
    onProgress(wordsScore(next), { found: next });
  };

  return (
    <form
      className="mx-auto flex w-full max-w-2xl flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <p className="text-center text-lg text-text-secondary">Собери слова из этих букв</p>
      <div className="flex flex-wrap justify-center gap-1.5" role="group" aria-label={`Буквы слова «${base}»`} data-testid="base-word">
        {[...base].map((letter, i) => (
          <button
            key={i}
            type="button"
            disabled={used.includes(i)}
            aria-label={`Буква ${letter}`}
            onClick={() => {
              setText(text + letter);
              inputRef.current?.focus({ preventScroll: true });
            }}
            className={cn(
              "h-12 w-10 rounded-lg border-2 text-2xl font-extrabold uppercase sm:h-14 sm:w-12 sm:text-3xl",
              used.includes(i)
                ? "border-border-subtle text-text-faint"
                : "cursor-pointer border-border-strong bg-bg-card hover:bg-surface-hover",
            )}
          >
            {letter}
          </button>
        ))}
      </div>
      <div key={shake} className={cn("flex gap-2", shake > 0 && say?.tone === "bad" && "fall-wrong")}>
        <input
          ref={inputRef}
          autoFocus
          type="text"
          value={text}
          aria-label="Твоё слово"
          placeholder="Твоё слово"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            setSay(wrongLayout(e.target.value) ? { text: "Переключи клавиатуру на русский язык", tone: "bad" } : null);
          }}
          className={WORD_INPUT}
        />
        <button
          type="button"
          aria-label="Стереть букву"
          onClick={() => {
            setText(text.slice(0, -1));
            inputRef.current?.focus({ preventScroll: true });
          }}
          className="flex w-14 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-strong hover:bg-surface-hover"
        >
          <Delete className="h-6 w-6" />
        </button>
        <button
          type="submit"
          aria-label="Готово"
          className="flex w-14 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-accent text-white hover:bg-accent-hover"
        >
          <CornerDownLeft className="h-6 w-6" />
        </button>
      </div>
      <Say tone={say?.tone}>{say?.text}</Say>
      <p className="text-lg">
        Очков: <strong className="tabular-nums">{wordsScore(found)}</strong>, слов: {found.length}
      </p>
      {found.length > 0 && (
        <ul className="flex max-h-32 flex-wrap gap-x-4 gap-y-1 overflow-y-auto text-lg" data-testid="found-words">
          {found.map((w) => (
            <li key={w}>
              {w} <span className="text-text-secondary">+{wordPoints(w)}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
