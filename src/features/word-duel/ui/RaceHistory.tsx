import { useState } from "react";
import { ChevronDown, Trophy } from "lucide-react";
import { cn } from "@/shared/lib";
import { countWins, isSameDay, type RaceRecord, useRaceHistory } from "../model/raceHistory";
import { getWordPack } from "../model/wordPacks";

const SHORT = 5;

function dayTitle(at: number, now: number): string {
  if (isSameDay(at, now)) return "Сегодня";
  if (isSameDay(at, now - 86_400_000)) return "Вчера";
  return new Date(at).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

const clock = (at: number) =>
  new Date(at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} с`;

interface RaceHistoryProps {
  /** Комната, в которой сейчас игрок: победы считаем по ней. */
  room?: string;
  /** Гонка, которая ещё идёт: её итоги показывать рано. */
  runningId?: number;
}

/** Таблица побед и прошлые гонки. Если гонок не было, ничего не показывает. */
export function RaceHistory({ room, runningId }: RaceHistoryProps) {
  const saved = useRaceHistory((s) => s.races);
  const clear = useRaceHistory((s) => s.clear);
  const [showAll, setShowAll] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [now] = useState(() => Date.now());

  const races = saved.filter((r) => r.id !== runningId);
  if (races.length === 0) return null;

  const today = races.filter((r) => isSameDay(r.at, now));
  const inRoom = room ? today.filter((r) => r.room === room) : [];
  const counted = inRoom.length > 0 ? inRoom : today;
  const wins = countWins(counted).filter((w) => w.wins > 0);
  const shown = showAll ? races : races.slice(0, SHORT);

  return (
    <section
      aria-labelledby="race-history-title"
      data-testid="race-history"
      className="flex flex-col gap-6 rounded-2xl border border-border-subtle bg-bg-card p-5"
    >
      {wins.length > 0 && (
        <div>
          <h3 className="text-lg font-bold text-text-primary">
            {inRoom.length > 0 ? "Победы в этой комнате" : "Победы сегодня"}
          </h3>
          <ol className="mt-2 divide-y divide-border-subtle" data-testid="race-wins">
            {wins.map((w) => (
              <li key={w.name} className="flex items-baseline justify-between gap-3 py-2 text-base">
                <span className="min-w-0 truncate font-semibold text-text-primary">{w.name}</span>
                <span className="shrink-0 text-text-secondary tabular-nums">
                  <strong className="text-lg text-text-primary">{w.wins}</strong> из {w.races}{" "}
                  {w.races % 10 === 1 && w.races % 100 !== 11 ? "гонки" : "гонок"}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <div>
        <h3 id="race-history-title" className="text-lg font-bold text-text-primary">
          История гонок
        </h3>
        <ul className="mt-2">
          {shown.map((race, i) => (
            <li key={race.id}>
              {(i === 0 || !isSameDay(shown[i - 1].at, race.at)) && (
                <p className="pt-2 pb-1 text-sm text-text-muted">{dayTitle(race.at, now)}</p>
              )}
              <RaceRow race={race} />
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {races.length > SHORT && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className={BUTTON}>
              {showAll ? "Показать меньше" : `Показать все (${races.length})`}
            </button>
          )}
          {confirming ? (
            <>
              <span className="text-text-primary">Удалить всю историю?</span>
              <button
                type="button"
                onClick={() => {
                  clear();
                  setConfirming(false);
                }}
                className={BUTTON}
              >
                Удалить
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={BUTTON}>
                Оставить
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className={BUTTON}>
              Очистить
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

const BUTTON =
  "cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 font-semibold text-text-secondary hover:border-border-strong hover:text-text-primary";

function RaceRow({ race }: { race: RaceRecord }) {
  const winner = race.results[0];
  return (
    <details className="group border-b border-border-subtle">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md py-2.5 text-base hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
        <span className="w-12 shrink-0 text-text-muted tabular-nums">{clock(race.at)}</span>
        <Trophy className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate font-semibold text-text-primary">
          {winner.name}
        </span>
        <span className="shrink-0 text-text-secondary tabular-nums">
          {winner.finishedMs !== null && seconds(winner.finishedMs)}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 text-text-muted transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <p className="pb-1 text-sm text-text-muted">
        {getWordPack(race.packId).title}, слов: {race.wordCount}
      </p>
      <ol className="pb-3">
        {race.results.map((r, i) => (
          <li
            key={r.id}
            className={cn("flex items-baseline gap-3 py-1 text-base", r.me && "font-semibold")}
          >
            <span className="w-6 shrink-0 text-right text-text-muted tabular-nums">
              {r.finishedMs === null ? "–" : i + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-text-primary">
              {r.name}
              {r.me && " (ты)"}
            </span>
            <span className="shrink-0 text-sm text-text-secondary tabular-nums">
              {r.finishedMs === null ? "не до конца" : seconds(r.finishedMs)}
              {r.finishedMs !== null && (
                <span className="hidden sm:inline">
                  , {r.wpm} сл/мин, точность {r.accuracy}%
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
