import { Avatar } from "@/features/word-duel";
import { cn } from "@/shared/lib";
import { alivePlayers, type PartyState } from "../model/partyEngine";

interface PartyRingProps {
  state: PartyState;
  myId: string;
  /** Сколько осталось от хода, 0..1. */
  left: number;
  seconds: number;
}

const R = 45;
const LENGTH = 2 * Math.PI * R;

/**
 * Круг класса: кто ходит, тот наверху, дальше очередь по часовой стрелке.
 * С каждым словом круг поворачивается, а вылетевшие из него уходят.
 */
export function PartyRing({ state, myId, left, seconds }: PartyRingProps) {
  const alive = alivePlayers(state);
  const activeId = state.players[state.turn]?.id;
  const from = Math.max(0, alive.findIndex((p) => p.id === activeId));
  const myTurn = activeId === myId;
  const size = alive.length <= 8 ? 56 : alive.length <= 16 ? 44 : alive.length <= 24 ? 36 : 30;
  const hurry = seconds <= 3;

  return (
    <div className="relative mx-auto my-1 aspect-square w-full max-w-[min(430px,54vh)]" data-testid="party-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-[17%] h-[66%] w-[66%] -rotate-90">
        <circle cx="50" cy="50" r={R} fill="none" strokeWidth="6" className="stroke-surface-hover" />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - left)}
          className={hurry ? "stroke-error" : "stroke-accent"}
        />
      </svg>
      <div
        className={cn(
          "absolute inset-[24%] flex flex-col items-center justify-center rounded-full",
          myTurn ? "bg-accent text-white" : "bg-bg-elevated text-text-primary",
        )}
      >
        <span className="text-sm font-semibold">Слово на</span>
        <span className="text-7xl leading-none font-extrabold sm:text-8xl" data-testid="party-letter">
          {state.letter}
        </span>
        <span className={cn("mt-1 text-lg font-bold tabular-nums", hurry && !myTurn && "text-error")}>
          {seconds} сек
        </span>
      </div>

      <ul aria-label="Кто ещё в игре">
        {alive.map((p, i) => {
          const step = (i - from + alive.length) % alive.length;
          const angle = -Math.PI / 2 + (step / alive.length) * 2 * Math.PI;
          const active = step === 0;
          return (
            <li
              key={p.id}
              title={p.name}
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-[left,top] duration-500"
              style={{ left: `${50 + 44 * Math.cos(angle)}%`, top: `${50 + 44 * Math.sin(angle)}%`, zIndex: active ? 2 : 1 }}
            >
              <span
                className={cn(
                  "rounded-full ring-offset-2 ring-offset-bg-card transition-transform duration-300",
                  active && "scale-125 ring-4 ring-accent",
                  !active && p.id === myId && "ring-3 ring-text-primary",
                )}
              >
                <Avatar name={p.name} px={size} />
              </span>
              <span className="sr-only">
                {p.name}
                {active ? ", сейчас ходит" : ""}
              </span>
              {p.lives > 1 && (
                <span
                  aria-label={`Жизней: ${p.lives}`}
                  className="absolute -right-1 -bottom-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-bg-card bg-text-primary px-1 text-xs font-bold text-bg-card"
                >
                  {p.lives}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
