import { useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, RotateCcw, Trophy } from "lucide-react";
import { cn } from "@/shared/lib";
import { loadBests, saveBest, type CodeLabBests } from "../model/bests";
import {
  LANGUAGE_LABELS,
  LANGUAGE_ORDER,
  SNIPPETS,
  type LabLanguage,
} from "../model/snippets";
import {
  backspace,
  computeResult,
  INITIAL_TYPING_STATE,
  typeKey,
} from "../model/typingEngine";

/** Мини-эксперимент: набор кода на HTML/CSS, Python и JS/TS. Прогресс курса не затрагивает. */
export function CodeTypingLab() {
  const [language, setLanguage] = useState<LabLanguage>("html");
  const [snippetIdx, setSnippetIdx] = useState(0);
  const [state, setState] = useState(INITIAL_TYPING_STATE);
  const [bests, setBests] = useState<CodeLabBests>(() => loadBests());
  const areaRef = useRef<HTMLDivElement>(null);

  const snippets = SNIPPETS[language];
  const snippet = snippets[snippetIdx] ?? snippets[0];
  const text = snippet.code;
  const finished = state.finishedAt !== null;
  const result = useMemo(
    () =>
      state.finishedAt === null ? null : computeResult(state, state.finishedAt),
    [state]
  );
  const best = bests[snippet.id];

  const reset = () => {
    setState(INITIAL_TYPING_STATE);
    areaRef.current?.focus();
  };

  const pick = (lang: LabLanguage, idx: number) => {
    setLanguage(lang);
    setSnippetIdx(idx);
    setState(INITIAL_TYPING_STATE);
    areaRef.current?.focus();
  };

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  const finishedId = finished ? snippet.id : null;
  useEffect(() => {
    if (!finishedId || !result) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBests((prev) => saveBest(prev, finishedId, result));
    // сохраняем один раз при завершении сниппета
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finishedId]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      setState((s) => backspace(text, s));
    } else if (e.key === "Enter") {
      e.preventDefault();
      setState((s) => typeKey(text, s, "\n", Date.now()));
    } else if (e.key.length === 1) {
      e.preventDefault();
      setState((s) => typeKey(text, s, e.key, Date.now()));
    }
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Язык"
          className="inline-flex rounded-lg border border-border-subtle bg-bg-elevated p-0.5"
        >
          {LANGUAGE_ORDER.map((lang) => (
            <button
              key={lang}
              type="button"
              role="tab"
              aria-selected={lang === language}
              onClick={() => pick(lang, 0)}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1 text-[13px] font-medium transition-colors",
                lang === language
                  ? "bg-bg-primary text-text-primary shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              {LANGUAGE_LABELS[lang]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {snippets.map((sn, i) => (
            <button
              key={sn.id}
              type="button"
              onClick={() => pick(language, i)}
              className={cn(
                "cursor-pointer rounded-md border px-2.5 py-1 text-xs transition-colors",
                i === snippetIdx
                  ? "border-topic-fixcode/50 bg-topic-fixcode/10 text-text-primary"
                  : "border-border-subtle text-text-secondary hover:text-text-primary"
              )}
            >
              {sn.title}
              {bests[sn.id] && (
                <Trophy className="ml-1 inline h-3 w-3 text-warning" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={areaRef}
        tabIndex={0}
        role="textbox"
        aria-label="Поле набора кода"
        onKeyDown={onKeyDown}
        className="min-h-[260px] cursor-text rounded-xl border border-border-strong bg-bg-secondary p-4 font-mono text-[15px] leading-7 outline-none focus:border-topic-fixcode/60 focus:ring-2 focus:ring-topic-fixcode/20"
      >
        <pre className="whitespace-pre-wrap break-words">
          {[...text].map((ch, i) => {
            const done = i < state.pos;
            const cur = i === state.pos && !finished;
            return (
              <span
                key={i}
                className={cn(
                  done && "text-text-primary",
                  !done && "text-text-faint",
                  cur &&
                    (state.wrong
                      ? "rounded-sm bg-danger/30 text-danger"
                      : "rounded-sm bg-topic-fixcode/30 text-text-primary")
                )}
              >
                {ch === "\n" ? (cur ? "↵\n" : "\n") : ch}
              </span>
            );
          })}
        </pre>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-1.5 text-text-muted">
          <Keyboard className="h-4 w-4" />
          {finished
            ? "Готово!"
            : "Печатайте — отступы после Enter ставятся сами"}
        </span>
        {result && (
          <span className="font-mono tabular-nums text-text-secondary">
            {result.cpm} зн/мин · точность {result.accuracy}%
          </span>
        )}
        {best && (
          <span className="font-mono tabular-nums text-text-muted">
            рекорд: {best.cpm} зн/мин
          </span>
        )}
        <button
          type="button"
          onClick={reset}
          className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle px-2.5 py-1 text-xs text-text-secondary transition-colors hover:text-text-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Заново
        </button>
      </div>
    </section>
  );
}
