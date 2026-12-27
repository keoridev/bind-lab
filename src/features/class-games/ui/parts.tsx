import type { ReactNode } from "react";
import { cn } from "@/shared/lib";

export const BIG_BUTTON =
  "inline-flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-6 text-lg font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40";
export const PLAIN_BUTTON =
  "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-bg-card px-5 text-base font-semibold hover:bg-surface-hover";
export const SMALL_BUTTON =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-card px-3 text-base font-semibold hover:bg-surface-hover";
export const WORD_INPUT =
  "h-16 w-full min-w-0 rounded-xl border-2 border-border-strong bg-bg-elevated px-4 text-center text-3xl font-bold placeholder:text-xl placeholder:font-normal placeholder:text-text-faint focus:border-accent focus:outline-none";

/** Что делать, по порядку. */
export function Steps({ steps }: { steps: readonly string[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((step, i) => (
        <li key={step} className="flex items-start gap-3 text-lg leading-snug">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-base font-bold text-white">
            {i + 1}
          </span>
          {step}
        </li>
      ))}
    </ol>
  );
}

/** Короткий ответ игры на слово. Место под него есть всегда, чтобы экран не прыгал. */
export function Say({ tone = "plain", children }: { tone?: "plain" | "good" | "bad"; children?: ReactNode }) {
  return (
    <p
      role="status"
      className={cn(
        "min-h-7 text-center text-lg font-semibold",
        tone === "good" ? "text-success" : tone === "bad" ? "text-error" : "text-text-secondary",
      )}
    >
      {children}
    </p>
  );
}
