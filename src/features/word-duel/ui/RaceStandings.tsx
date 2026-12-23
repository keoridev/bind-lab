import { useEffect, useState } from "react";
import { cn, readSharedNick } from "@/shared/lib";
import {
  nameKey,
  pointsLabel,
  racesForStandings,
  rankStandings,
  type Standing,
  type TopView,
  toTopView,
  useRaceHistory,
} from "../model/raceHistory";
import { fetchSharedTop } from "../api/raceTopApi";
import { type RaceTopStatus, useRaceTopStatus } from "../model/useRaceTopSync";
import { Podium } from "./Podium";

const RULES = "1-е место даёт 3 очка, 2-е — 2, 3-е — 1.";

function useStandings(room?: string, runningId?: number): Standing[] {
  const races = useRaceHistory((s) => s.races);
  const [now] = useState(() => Date.now());
  return rankStandings(
    racesForStandings(races, now, room).filter((r) => r.id !== runningId),
  ).filter((s) => s.points > 0);
}

/** Общий топ из базы; null — ещё грузится или его нет. */
function useSharedTop(enabled: boolean): TopView | null {
  const [view, setView] = useState<TopView | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    fetchSharedTop(readSharedNick())
      .then((next) => {
        if (!stopped) setView(next);
      })
      .catch(() => {
        /* нет сети — покажем гонки этого компьютера */
      });
    return () => {
      stopped = true;
    };
  }, [enabled]);
  return enabled && view && view.top.length > 0 ? view : null;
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
  const myself = myName ?? readSharedNick();
  const shared = useSharedTop(!room);
  const { top, me } = shared ?? toTopView(table, myself);
  if (top.length === 0 && !showEmpty) return null;

  return (
    <section aria-labelledby="race-top-title" data-testid="race-top" className={className}>
      <h2 id="race-top-title" className="text-center text-lg font-bold text-text-primary">
        {top.length === 0
          ? "Кто займёт первое место?"
          : room
            ? "Топ-3 в этой комнате"
            : shared
              ? "Общий топ-3 за неделю"
              : "Топ-3 гонок за неделю"}
      </h2>
      <div className="mt-3">
        <Podium
          places={top.map((s) => ({
            name: s.name,
            note: pointsLabel(s.points),
            me: nameKey(s.name) === nameKey(myself),
          }))}
        />
      </div>
      <p className="mt-3 text-center text-base text-text-secondary">
        {me && me.place > 3
          ? `Ты на ${me.place}-м месте: ${pointsLabel(me.points)}. До топ-3 ещё ${pointsLabel(top[2].points - me.points + 1)}.`
          : RULES}
      </p>
    </section>
  );
}

/** Полный счёт комнаты списком — под итогами гонки. */
export function RaceScore({ room, myName, runningId }: Omit<RaceTopProps, "showEmpty">) {
  const table = useStandings(room, runningId);
  const isMe = (s: Standing) => myName !== undefined && nameKey(s.name) === nameKey(myName);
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
              isMe(s) && "font-bold",
            )}
          >
            <span className="w-6 shrink-0 text-right text-text-muted tabular-nums">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-text-primary">
              {s.name}
              {isMe(s) && " (ты)"}
            </span>
            <span className="shrink-0 text-text-primary tabular-nums">{pointsLabel(s.points)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const STATUS_TEXT: Record<RaceTopStatus, string> = {
  guest:
    "Результаты пока видны только в этой комнате. Чтобы они попали в общий топ, учителю нужно войти в аккаунт. Это можно сделать и после урока.",
  checking: "Проверяем аккаунт…",
  student: "Гонки этого аккаунта не попадают в общий топ: их записывает только учитель.",
  ready: "Результаты попадут в общий топ.",
  error:
    "Не получилось записать результаты в общий топ. Они сохранены на этом компьютере и отправятся позже.",
};

/** Подсказка ведущему: попадут ли гонки в общий топ. */
export function RaceTopHint() {
  const status = useRaceTopStatus((s) => s.status);
  return (
    <p role="status" data-testid="race-top-hint" className="text-sm text-text-secondary">
      {STATUS_TEXT[status]}
    </p>
  );
}
