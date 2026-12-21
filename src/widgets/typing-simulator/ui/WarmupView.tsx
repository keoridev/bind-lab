import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Flame, RotateCcw, Sparkles } from "lucide-react";
import {
  initialState,
  typeKey,
  type TypingState,
} from "@/features/code-typing";
import {
  keyStatId,
  useSessionStore,
  type KeyLayout,
  type KeyStat,
  type KeyStats,
} from "@/entities/session";
import { cn, soundSynth } from "@/shared/lib";
import {
  buildWarmup,
  openedRowsFromProgress,
  type WarmupSeries,
} from "../model/weakSeries";

interface WarmupViewProps {
  layout: KeyLayout;
  onClose: () => void;
}

const keyName = (ch: string) => (ch === "\n" ? "Enter" : ch === " " ? "␣" : ch);

function accuracyOf(s: KeyStat | undefined): number | null {
  if (!s) return null;
  const total = s.hits + s.misses;
  return total === 0 ? null : Math.round((s.hits / total) * 100);
}

/** Короткая разминка 60–90 секунд на слабых клавишах (или по открытым рядам, пока слабых нет). */
export function WarmupView({ layout, onClose }: WarmupViewProps) {
  const [round, setRound] = useState(0);
  // Статистика на старте раунда нужна, чтобы показать «было → стало»
  const [snapshot, setSnapshot] = useState<{
    stats: KeyStats;
    series: WarmupSeries;
  } | null>(null);

  useEffect(() => {
    const { keyStats, completedLevelIds } = useSessionStore.getState();
    const series = buildWarmup({
      layout,
      stats: keyStats,
      rows: openedRowsFromProgress(completedLevelIds),
    });
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSnapshot({ stats: keyStats, series });
  }, [layout, round]);

  if (!snapshot) return null;
  return (
    <WarmupRound
      key={`${layout}:${round}`}
      layout={layout}
      series={snapshot.series}
      before={snapshot.stats}
      onClose={onClose}
      onAgain={() => setRound((r) => r + 1)}
    />
  );
}

function WarmupRound({
  layout,
  series,
  before,
  onClose,
  onAgain,
}: {
  layout: KeyLayout;
  series: WarmupSeries;
  before: KeyStats;
  onClose: () => void;
  onAgain: () => void;
}) {
  const recordKeyStats = useSessionStore((s) => s.recordKeyStats);
  const { text } = series;
  const [state, setState] = useState<TypingState>(() => initialState(text));
  const stateRef = useRef(state);
  const runStats = useRef<Record<string, KeyStat>>({});
  const savedRef = useRef(false);
  const [result, setResult] = useState<Record<string, KeyStat> | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const cur = stateRef.current;
      if (cur.finished || e.ctrlKey || e.metaKey || e.altKey || e.isComposing)
        return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      let key: string | null = null;
      if (e.key === "Enter") key = "\n";
      else if (e.key.length === 1) key = e.key;
      if (key === null) return;
      e.preventDefault();
      const expected = text[cur.pos];
      const next = typeKey(text, cur, key, performance.now());
      if (next.errors > cur.errors) {
        soundSynth.playError();
        const s = (runStats.current[expected] ??= { hits: 0, misses: 0 });
        s.misses += 1;
      } else if (next.typed > cur.typed) {
        soundSynth.playKeyClick();
        const s = (runStats.current[expected] ??= { hits: 0, misses: 0 });
        s.hits += 1;
      }
      stateRef.current = next;
      setState(next);
      if (next.finished && !savedRef.current) {
        savedRef.current = true;
        soundSynth.playSuccess();
        recordKeyStats(layout, runStats.current);
        setResult({ ...runStats.current });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [text, layout, recordKeyStats]);

  const pct = Math.round((state.pos / Math.max(text.length, 1)) * 100);
  const improvements = useMemo(() => {
    if (!result) return [];
    const chars =
      series.focus.length > 0
        ? series.focus
        : Object.keys(result)
            .filter((c) => result[c].misses > 0)
            .slice(0, 4);
    return chars.map((ch) => {
      const now = accuracyOf(result[ch]);
      const was = accuracyOf(before[keyStatId(layout, ch)]);
      return {
        ch,
        was,
        now,
        better: now !== null && (was === null || now >= was),
      };
    });
  }, [result, series.focus, before, layout]);

  const totalMisses = result
    ? Object.values(result).reduce((a, s) => a + s.misses, 0)
    : 0;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
          {series.kind === "weak" ? (
            <Flame className="h-4 w-4 text-warning" />
          ) : (
            <Sparkles className="h-4 w-4 text-text-secondary" />
          )}
          {series.kind === "weak" ? "Повтор слабых клавиш" : "Разминка"}
          <span className="rounded bg-bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-text-secondary">
            {layout}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-bg-elevated px-2.5 py-1 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />К уровню
        </button>
      </div>

      <p className="text-xs text-text-muted">
        {series.kind === "weak"
          ? `Больше всего ошибок на: ${series.focus.map(keyName).join(" · ")}. Сначала слоги, затем слова.`
          : "Слабых клавиш пока не накопилось — разогреваем пальцы на уже открытых рядах."}
      </p>

      <div
        aria-label="Серия для разминки"
        className="rounded-lg border border-border-subtle bg-bg-primary p-4 font-mono text-[26px] leading-[1.6] whitespace-pre-wrap break-words"
      >
        {[...text].map((ch, i) => {
          const done = i < state.pos;
          const cur = i === state.pos && !state.finished;
          const focus = series.focus.includes(ch);
          return (
            <span
              key={i}
              className={cn(
                done ? "text-text-faint" : "text-text-primary",
                !done && focus && "text-warning",
                cur &&
                  (state.wrong !== null
                    ? "rounded-sm bg-error/25 text-error underline decoration-error"
                    : "rounded-sm bg-accent text-white"),
              )}
            >
              {ch === "\n" ? (cur ? "↵\n" : "\n") : ch}
            </span>
          );
        })}
      </div>

      <div
        className="h-1.5 overflow-hidden rounded-full bg-surface-hover"
        aria-hidden="true"
      >
        <div
          className="h-full bg-accent transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>

      {state.wrong !== null && !state.finished && (
        <p role="status" className="text-sm font-medium text-error">
          Нужно: {keyName(text[state.pos] ?? "")} — нажми её, ошибка не
          засчитывается повторно.
        </p>
      )}

      {result && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-lg border border-success/40 bg-success/[0.06] p-4"
        >
          <div className="text-sm font-semibold text-text-primary">
            Готово!{" "}
            {totalMisses === 0
              ? "Без единой ошибки."
              : `Ошибок: ${totalMisses}.`}
          </div>
          {improvements.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {improvements.map(({ ch, was, now, better }) => (
                <li
                  key={ch}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-xs",
                    better
                      ? "border-success/40 bg-success/10 text-text-primary"
                      : "border-warning/40 bg-warning/10 text-text-primary",
                  )}
                >
                  <strong>{keyName(ch)}</strong>
                  <span className="text-text-muted">
                    {was === null ? "новая" : `было ${was}%`} →{" "}
                    {now === null ? "—" : `${now}%`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              autoFocus
              onClick={onAgain}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Повторить ещё раз
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3.5 py-2 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              К уровню
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
