import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Keyboard, RotateCcw, Trophy } from "lucide-react";
import { cn, soundSynth } from "@/shared/lib";
import {
  backspace,
  computeMetrics,
  describeKey,
  initialState,
  layoutHint,
  lineProgress,
  typeKey,
  type TypingMetrics,
  type TypingState,
} from "../model/engine";

export interface CodeTypingBest {
  cpm: number | null;
  accuracy: number;
  timeMs?: number;
}

interface CodeTypingAreaProps {
  text: string;
  best?: CodeTypingBest;
  onFinish?: (result: TypingMetrics) => void;
  onNext?: () => void;
  onRestart: () => void;
  /** Подпись под полем до начала ввода. */
  idleHint?: string;
}

function fmtTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Поле набора кода: посимвольная подсветка, автоотступ после Enter, подсказка при ошибке,
 * честные метрики. Состояние сбрасывается ремонтом компонента (`key` у родителя).
 */
export function CodeTypingArea({
  text,
  best,
  onFinish,
  onNext,
  onRestart,
  idleHint = "Печатай — отступы после Enter ставятся сами",
}: CodeTypingAreaProps) {
  const [state, setState] = useState<TypingState>(() => initialState(text));
  const [now, setNow] = useState(0);
  const stateRef = useRef(state);
  const areaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    areaRef.current?.focus();
  }, []);

  // Часы тикают только пока идёт ввод; Date.now берём в колбэке, а не при рендере
  const running = state.lastAt !== null && !state.finished;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [running]);

  const commit = (next: TypingState) => {
    const prev = stateRef.current;
    stateRef.current = next;
    setState(next);
    if (next.errors > prev.errors) soundSynth.playError();
    if (next.finished && !prev.finished) {
      soundSynth.playSuccess();
      onFinish?.(computeMetrics(next));
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const cur = stateRef.current;
    if (cur.finished) {
      if (e.key === "Enter") {
        e.preventDefault();
        onNext?.();
      }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      commit(backspace(text, cur));
    } else if (e.key === "Enter") {
      e.preventDefault();
      commit(typeKey(text, cur, "\n", Date.now()));
    } else if (e.key.length === 1) {
      e.preventDefault();
      commit(typeKey(text, cur, e.key, Date.now()));
    }
    // Tab и остальное не трогаем: фокус должен уходить с поля клавиатурой
  };

  const metrics = computeMetrics(state, running ? now || undefined : undefined);
  const { line, total } = lineProgress(text, state.pos);
  const expected = text[state.pos] ?? "";
  const hint =
    state.wrong !== null
      ? (layoutHint(state.wrong, expected) ??
        `Нужно: ${describeKey(expected)}${
          state.wrong.length === 1
            ? ` (нажато: ${describeKey(state.wrong)})`
            : ""
        } · Backspace — исправить`)
      : null;
  const pct = Math.round((state.pos / text.length) * 100);

  return (
    <div className="space-y-3">
      <div
        ref={areaRef}
        tabIndex={0}
        role="textbox"
        aria-label="Поле набора кода"
        onKeyDown={onKeyDown}
        className="relative cursor-text rounded-xl border border-border-strong bg-bg-secondary p-4 pb-5 font-mono text-[15px] leading-7 outline-none focus:border-topic-fixcode/60 focus:ring-2 focus:ring-topic-fixcode/20"
      >
        <pre className="font-[inherit] break-words whitespace-pre-wrap">
          {[...text].map((ch, i) => {
            const done = i < state.pos;
            const cur = i === state.pos && !state.finished;
            return (
              <span
                key={i}
                className={cn(
                  done ? "text-text-muted" : "text-text-primary",
                  cur &&
                    (state.wrong !== null
                      ? "rounded-sm bg-error/25 text-error underline decoration-error decoration-2 underline-offset-4"
                      : "rounded-sm bg-topic-fixcode/35 text-text-primary"),
                )}
              >
                {ch === "\n" && cur ? "↵\n" : ch}
              </span>
            );
          })}
        </pre>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-b-xl bg-border-subtle"
        >
          <div
            className="h-full bg-topic-fixcode transition-[width] duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <p
        role="status"
        className={cn(
          "min-h-5 text-sm",
          hint ? "font-medium text-error" : "text-text-muted",
        )}
      >
        {state.finished ? (
          <span className="font-medium text-success">
            Готово! Enter — следующий сниппет
          </span>
        ) : hint ? (
          hint
        ) : (
          <span className="inline-flex items-center gap-1.5">
            <Keyboard className="h-4 w-4" />
            {idleHint}
          </span>
        )}
      </p>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-sm tabular-nums">
        <Stat
          label="прогресс"
          value={`${state.pos} из ${text.length}, строка ${line} из ${total}`}
        />
        <Stat label="точность" value={`${metrics.accuracy}%`} />
        <Stat label="время" value={fmtTime(metrics.activeMs)} />
        <Stat
          label="скорость"
          value={metrics.cpm === null ? "—" : `${metrics.cpm} знаков/мин`}
          title="Скорость считается после 20 символов и 3 секунд активного ввода"
        />
        {best && (
          <span className="inline-flex items-center gap-1 text-text-muted">
            <Trophy className="h-3.5 w-3.5 text-warning" />
            рекорд:{" "}
            {best.cpm === null
              ? "точность " + best.accuracy + "%"
              : `${best.cpm} знаков/мин`}
          </span>
        )}
        <span className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle px-2.5 py-1 font-sans text-xs text-text-secondary transition-colors hover:text-text-primary"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Заново
          </button>
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 font-sans text-xs transition-colors",
                state.finished
                  ? "border-transparent bg-accent text-white hover:bg-accent-hover"
                  : "border-border-subtle text-text-secondary hover:text-text-primary",
              )}
            >
              Дальше
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </span>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  title,
}: {
  label: string;
  value: string;
  title?: string;
}) {
  return (
    <div title={title} className="flex items-baseline gap-1.5">
      <span className="font-sans text-xs text-text-faint">{label}</span>
      <span className="text-text-primary">{value}</span>
    </div>
  );
}
