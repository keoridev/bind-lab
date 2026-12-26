import { useRef } from "react";
import { useSessionStore } from "@/entities/session";
import { cn, isNewYearSeason, soundSynth } from "@/shared/lib";
import type { MascotMood } from "../model/mascotMood";

/** Столько щелчков, и ему щекотно. */
const TICKLES = 7;

interface KeycapMascotProps {
  mood: MascotMood;
  phrase: string;
  className?: string;
}

const MOOD_ACCENT: Record<
  MascotMood,
  { stroke: string; glow: string; bubble: string; text: string }
> = {
  idle: {
    stroke: "var(--bl-border-strong)",
    glow: "var(--bl-accent)",
    bubble: "border-border-subtle bg-bg-elevated",
    text: "text-text-secondary",
  },
  hint: {
    stroke: "var(--bl-accent)",
    glow: "var(--bl-accent)",
    bubble: "border-accent/40 bg-accent/10",
    text: "text-accent-pale",
  },
  happy: {
    stroke: "var(--bl-success)",
    glow: "var(--bl-success)",
    bubble: "border-success/40 bg-success/10",
    text: "text-success",
  },
  oops: {
    stroke: "var(--bl-error)",
    glow: "var(--bl-error)",
    bubble: "border-error/40 bg-error/10",
    text: "text-error",
  },
};

export function KeycapMascot({ mood, phrase, className }: KeycapMascotProps) {
  const palette = MOOD_ACCENT[mood];
  const festive = isNewYearSeason();
  const findSecret = useSessionStore((s) => s.findSecret);
  const tickles = useRef(0);
  const tickle = () => {
    tickles.current += 1;
    soundSynth.playPop(tickles.current * 2);
    if (tickles.current >= TICKLES) findSecret("secret_tickle");
  };

  return (
    <div
      data-timer-ignore
      role="status"
      aria-live="polite"
      data-mood={mood}
      className={cn(
        "kids-mascot flex items-center gap-2.5 select-none",
        className
      )}
    >
      {/* Щелчок не забирает курсор из поля, где печатают */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Клавиша-помощник"
        onMouseDown={(e) => e.preventDefault()}
        onClick={tickle}
        className="shrink-0 cursor-pointer rounded-lg active:scale-90"
      >
      {/* Компактный SVG-маскот «живой кейкап» */}
      <svg
        viewBox={festive ? "0 -10 48 58" : "0 0 48 48"}
        className={cn(
          "h-11 w-11 shrink-0 transition-transform duration-200",
          mood === "happy" && "-translate-y-0.5 scale-105",
          mood === "oops" && "translate-y-[1px]"
        )}
        aria-hidden="true"
      >
        {/* Нижняя 3D-подложка кейкапа */}
        <rect
          x="5"
          y="10"
          width="38"
          height="34"
          rx="10"
          fill="var(--bl-bg-elevated)"
          stroke={palette.stroke}
          strokeWidth="2"
        />
        {/* Верхняя грань кейкапа */}
        <rect
          x="7"
          y="6"
          width="34"
          height="31"
          rx="8"
          fill="var(--bl-bg-card)"
          stroke={palette.stroke}
          strokeWidth="1.8"
        />

        {/* Колпак на новогодние праздники */}
        {festive && (
          <g>
            <path d="M10 8 C13 -3 24 -9 37 -5 C33 -3 35 3 38 8Z" fill="#c4161c" />
            <circle cx="38" cy="-4" r="3.6" fill="#ffffff" stroke="#a3b5a9" strokeWidth="0.8" />
            <rect x="7" y="5" width="34" height="6" rx="3" fill="#ffffff" stroke="#a3b5a9" strokeWidth="0.8" />
          </g>
        )}

        {/* Искры радости / лампочка подсказки */}
        {mood === "happy" && !festive && (
          <g stroke="var(--bl-success)" strokeWidth="2" strokeLinecap="round">
            <path d="M24 1v3" />
            <path d="M12 3l2 2" />
            <path d="M36 3l-2 2" />
          </g>
        )}
        {mood === "hint" && (
          <circle cx="37" cy="11" r="3" fill="var(--bl-accent)" />
        )}

        {/* Глаза */}
        {mood === "happy" ? (
          <g
            fill="none"
            stroke="var(--bl-text-primary)"
            strokeWidth="2.2"
            strokeLinecap="round"
          >
            <path d="M15 20q2.5-3 5 0" />
            <path d="M28 20q2.5-3 5 0" />
          </g>
        ) : mood === "oops" ? (
          <g
            fill="none"
            stroke="var(--bl-text-primary)"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="17.5" cy="19.5" r="2.2" fill="var(--bl-text-primary)" />
            <circle cx="30.5" cy="19.5" r="2.2" fill="var(--bl-text-primary)" />
            <path d="M14.5 15l4 1.5" />
            <path d="M33.5 15l-4 1.5" />
          </g>
        ) : (
          <g fill="var(--bl-text-primary)">
            <circle cx="17.5" cy="19.5" r="2.3" />
            <circle cx="30.5" cy="19.5" r="2.3" />
            {mood === "hint" && (
              <>
                <circle cx="18.2" cy="18.8" r="0.8" fill="var(--bl-bg-card)" />
                <circle cx="31.2" cy="18.8" r="0.8" fill="var(--bl-bg-card)" />
              </>
            )}
          </g>
        )}

        {/* Рот / эмоция */}
        {mood === "happy" && (
          <path
            d="M19 26q5 4.5 10 0"
            fill="none"
            stroke="var(--bl-success)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}
        {mood === "idle" && (
          <path
            d="M20.5 26.5q3.5 2.5 7 0"
            fill="none"
            stroke="var(--bl-text-secondary)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
        {mood === "hint" && (
          <path
            d="M21 26.5h6"
            fill="none"
            stroke="var(--bl-accent)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}
        {mood === "oops" && (
          <circle
            cx="24"
            cy="27"
            r="2.4"
            fill="none"
            stroke="var(--bl-error)"
            strokeWidth="2"
          />
        )}

        {/* Тактильная насечка снизу клавиши */}
        <line
          x1="20"
          y1="33"
          x2="28"
          y2="33"
          stroke={palette.glow}
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
      </button>

      {/* Компактная реплика */}
      <div
        className={cn(
          "kids-bubble rounded-lg border px-3 py-1.5 text-sm font-medium leading-snug transition-colors",
          palette.bubble,
          palette.text
        )}
      >
        {phrase}
      </div>
    </div>
  );
}
