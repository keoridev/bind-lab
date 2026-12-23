import { useState } from "react";
import { cn, readSharedNick } from "@/shared/lib";
import {
  pointsLabel,
  racesForStandings,
  rankStandings,
  type Standing,
  useRaceHistory,
} from "../model/raceHistory";
import { Podium } from "./Podium";

const RULES = "1-е место даёт 3 очка, 2-е — 2, 3-е — 1.";

function useStandings(room?: string, runningId?: number): Standing[] {
  const races = useRaceHistory((s) => s.races);
  const [now] = useState(() => Date.now());
  return rankStandings(
    racesForStandings(races, now, room).filter((r) => r.id !== runningId),
  ).filter((s) => s.points > 0);
}

interface RaceTopProps {
  /** Комната, в которой сейчас игрок. Без неё — счёт за неделю. */
  room?: string;
  /** Как игрок подписан в комнате. */
  myName?: string;
  /** Гонка, которая ещё идёт: очки за неё считать рано. */
  runningId?: number;
  /** Показывать пустой пьедестал, если гонок ещё не было. */
  showEmpty?: boolean;
  className?: string;
}

/** Топ-3 по очкам и место самого игрока, если он ниже. */
export function RaceTop({ room, myName, runningId, showEmpty, className }: RaceTopProps) {
  const table = useStandings(room, runningId);
  const me = myName ?? readSharedNick();
  if (table.length === 0 && !showEmpty) return null;
  const myIndex = table.findIndex((s) => s.name === me);

  return (
    <section aria-labelledby="race-top-title" data-testid="race-top" className={className}>
      <h2 id="race-top-title" className="text-center text-lg font-bold text-text-primary">
        {table.length === 0
          ? "Кто займёт первое место?"
          : room
            ? "Топ-3 в этой комнате"
            : "Топ-3 гонок за неделю"}
      </h2>
      <div className="mt-3">
        <Podium
          places={table.slice(0, 3).map((s) => ({
            name: s.name,
            note: pointsLabel(s.points),
            me: s.name === me,
          }))}
        />
      </div>
      <p className="mt-3 text-center text-base text-text-secondary">
        {myIndex > 2
          ? `Ты на ${myIndex + 1}-м месте: ${pointsLabel(table[myIndex].points)}. До топ-3 ещё ${pointsLabel(table[2].points - table[myIndex].points + 1)}.`
          : RULES}
      </p>
    </section>
  );
}

/** Полный счёт комнаты списком — под итогами гонки. */
export function RaceScore({ room, myName, runningId }: Omit<RaceTopProps, "showEmpty">) {
  const table = useStandings(room, runningId);
  if (table.length === 0) return null;

  return (
    <section
      aria-labelledby="race-score-title"
      data-testid="race-score"
      className="rounded-xl border border-border-subtle bg-bg-card p-5"
    >
      <h3 id="race-score-title" className="text-lg font-bold text-text-primary">
        Общий счёт в комнате
      </h3>
      <p className="text-sm text-text-muted">{RULES}</p>
      <ol className="mt-2 divide-y divide-border-subtle">
        {table.map((s, i) => (
          <li
            key={s.name}
            className={cn(
              "flex items-baseline gap-3 py-2 text-base",
              s.name === myName && "font-bold",
            )}
          >
            <span className="w-6 shrink-0 text-right text-text-muted tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-text-primary">
              {s.name}
              {s.name === myName && " (ты)"}
            </span>
            <span className="shrink-0 text-text-primary tabular-nums">{pointsLabel(s.points)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
