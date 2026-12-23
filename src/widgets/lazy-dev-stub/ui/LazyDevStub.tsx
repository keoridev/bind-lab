import { useEffect, useState } from "react";
import { AlarmClock, ArrowRight } from "lucide-react";
import { cn } from "@/shared/lib";
import { wakeProgressState, wakeReply } from "../model/wakeReplies";

interface LazyDevStubProps {
  sectionTitle: string;
  onGoUseful: () => void;
  /** Текст кнопки «пойти заняться полезным», например «Пока потренируюсь в Печати». */
  usefulLabel: string;
}

/** Мемная заглушка для разделов, которые ещё не готовы. */
export function LazyDevStub({ sectionTitle, onGoUseful, usefulLabel }: LazyDevStubProps) {
  const [wakes, setWakes] = useState(0);
  const phrase = wakeReply(wakes);
  const progress = wakeProgressState(wakes);
  const [typedLen, setTypedLen] = useState(0);

  // Фраза печатается по буквам, как будто маскот правда говорит
  useEffect(() => {
    if (typedLen >= phrase.length) return;
    const id = window.setTimeout(() => setTypedLen((n) => n + 1), 32);
    return () => window.clearTimeout(id);
  }, [typedLen, phrase]);

  const wake = () => {
    setWakes((n) => n + 1);
    setTypedLen(0);
  };

  return (
    <section
      data-timer-ignore
      data-testid="lazy-dev-stub"
      className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-4 py-10 text-center"
    >
      <p className="rounded-full bg-warning/15 px-3 py-1 text-xs font-semibold text-warning">
        Раздел «{sectionTitle}» в разработке
      </p>

      <div className="lazy-dev-enter flex flex-col items-center gap-4">
        <div
          className="relative max-w-md rounded-2xl border border-border-subtle bg-bg-card px-5 py-3 text-base font-medium text-text-primary shadow-card"
          role="status"
          aria-live="polite"
          aria-label={phrase}
        >
          <span aria-hidden="true">
            {phrase.slice(0, typedLen)}
            <span className="opacity-0">{phrase.slice(typedLen)}</span>
          </span>
          <span
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-r border-b border-border-subtle bg-bg-card"
          />
        </div>

        <div className="relative">
          <SleepyMascot awake={wakes > 0 && typedLen < phrase.length} />
          <span aria-hidden="true" className="lazy-dev-z absolute top-4 -right-5 tabular-nums text-xl font-bold text-text-muted">
            z
          </span>
          <span aria-hidden="true" className="lazy-dev-z lazy-dev-z-2 absolute -top-1 -right-10 tabular-nums text-2xl font-bold text-text-muted">
            Z
          </span>
        </div>
      </div>

      <div className="w-full max-w-sm">
        <div className="mb-1 flex justify-between text-xs text-text-muted">
          <span>Готовность</span>
          <span className="tabular-nums">{progress.percentLabel}</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-bg-elevated">
          <div
            style={{ width: `${progress.widthPercent}%` }}
            className="h-full rounded-full bg-accent transition-all duration-300"
          />
        </div>
        <p className="mt-1.5 text-[11px] text-text-faint">{progress.caption}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={wake}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2 text-sm font-semibold text-text-primary shadow-card transition-colors hover:border-border-strong"
        >
          <AlarmClock className="h-4 w-4 text-warning" />
          Разбудить разработчика
          {wakes > 0 && <span className="tabular-nums text-xs text-text-muted">×{wakes}</span>}
        </button>
        <button
          type="button"
          onClick={onGoUseful}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          {usefulLabel}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

function SleepyMascot({ awake }: { awake: boolean }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-28 w-28 transition-transform", awake && "-translate-y-1")} aria-hidden="true">
      <rect x="5" y="10" width="38" height="34" rx="10" fill="var(--bl-bg-elevated)" stroke="var(--bl-border-strong)" strokeWidth="2" />
      <rect x="7" y="6" width="34" height="31" rx="9" fill="var(--bl-bg-card)" stroke="var(--bl-border-strong)" strokeWidth="2" />
      {awake ? (
        <>
          <circle cx="17" cy="19" r="2.6" fill="var(--bl-text-primary)" />
          <circle cx="31" cy="19" r="2.6" fill="var(--bl-text-primary)" />
          <ellipse cx="24" cy="28" rx="3" ry="2.4" fill="var(--bl-text-primary)" />
        </>
      ) : (
        <>
          <path d="M13.5 19.5 q3.5 2.5 7 0" stroke="var(--bl-text-primary)" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M27.5 19.5 q3.5 2.5 7 0" stroke="var(--bl-text-primary)" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M20 28 q4 2 8 0" stroke="var(--bl-text-primary)" strokeWidth="2" fill="none" strokeLinecap="round" />
          <circle cx="31" cy="29" r="1.6" fill="var(--bl-accent)" opacity="0.7" />
        </>
      )}
    </svg>
  );
}
