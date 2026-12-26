import { cn } from "@/shared/lib";
import type { Drop } from "../model/fallEngine";

const CANOPY: Record<Drop["kind"], [string, string]> = {
  word: ["var(--bl-accent)", "#ffffff"],
  freeze: ["#3b9ddd", "#e3f4ff"],
  star: ["#f0a800", "#fff3c4"],
};
const NOTE: Partial<Record<Drop["kind"], string>> = { freeze: "❄", star: "★" };

/** Парашют со словом. Набранные буквы гаснут, следующая выделена. */
export function Parachute({ drop, typed, active }: { drop: Drop; typed: number; active: boolean }) {
  const [a, b] = CANOPY[drop.kind];
  return (
    <span className="flex flex-col items-center">
      <svg viewBox="0 0 64 44" className="h-11 w-16" aria-hidden="true">
        <path d="M6 22 28 43M58 22 36 43M22 23 30 43M42 23 34 43" stroke="var(--bl-text-secondary)" strokeWidth="1.2" />
        <path d="M4 23a28 21 0 0 1 56 0q-7-5-14 0-7-5-14 0-7-5-14 0-7-5-14 0z" fill={a} />
        <path d="M18 23q2-16 14-21 12 5 14 21-7-5-14 0-7-5-14 0z" fill={b} />
        <path d="M4 23a28 21 0 0 1 56 0q-7-5-14 0-7-5-14 0-7-5-14 0-7-5-14 0z" fill="none" stroke="var(--bl-text-primary)" strokeWidth="1.5" />
        {NOTE[drop.kind] && (
          <text x="32" y="17" textAnchor="middle" fontSize="13" fill={a}>
            {NOTE[drop.kind]}
          </text>
        )}
      </svg>
      <span
        className={cn(
          "-mt-0.5 rounded-lg border-2 bg-bg-card px-2.5 py-0.5 text-xl font-bold whitespace-nowrap sm:text-2xl",
          active ? "border-accent" : "border-border-strong",
        )}
      >
        {[...drop.word].map((ch, i) => (
          <span
            key={i}
            className={
              active && i < typed
                ? "text-text-primary opacity-30"
                : active && i === typed
                  ? "text-accent-soft underline underline-offset-4"
                  : "text-text-primary"
            }
          >
            {ch}
          </span>
        ))}
      </span>
    </span>
  );
}
