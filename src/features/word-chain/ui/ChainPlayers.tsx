import { Clock, Heart, Trophy } from "lucide-react";
import { Avatar } from "@/features/word-duel";
import { cn } from "@/shared/lib";
import { type ChainGameState, type ChainPlayer, MAX_ATTEMPTS, MAX_HEARTS } from "../model/chainEngine";
import { wordsLabel } from "../model/labels";

const LOW_TIME_MS = 12_000;

function formatChessClock(ms: number): string {
  const totalSec = Math.max(0, ms) / 1000;
  if (totalSec < 15) return `${totalSec.toFixed(1)} с`;
  const whole = Math.ceil(totalSec);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Время игрока сейчас: часы идут только у того, кто ходит. */
function liveTime(game: ChainGameState, player: ChainPlayer, now: number): number {
  const ticking = isTurn(game, player) && game.turnStartedAtMs > 0;
  return Math.max(0, player.timeLeftMs - (ticking ? Math.max(0, now - game.turnStartedAtMs) : 0));
}

function isTurn(game: ChainGameState, player: ChainPlayer): boolean {
  return game.phase === "playing" && game.players[game.activePlayerIndex].id === player.id;
}

interface PlayerProps {
  game: ChainGameState;
  player: ChainPlayer;
  now: number;
  /** Это игрок за этим компьютером. */
  me: boolean;
}

/** Большая карточка: таймер, счёт слов, попытки на всю игру и пропуски. */
export function ChainPlayerCard({ game, player: p, now, me }: PlayerProps) {
  const turn = isTurn(game, p);
  const winner = game.phase === "finished" && game.winnerId === p.id;
  const timeMs = liveTime(game, p, now);
  const timeLow = timeMs <= LOW_TIME_MS;
  const timePct = Math.min(100, Math.round((timeMs / Math.max(1000, game.initialTimeMs)) * 100));

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border-2 p-4 transition-colors",
        turn
          ? "border-accent bg-accent/[0.08]"
          : winner
            ? "border-success/60 bg-success/[0.06]"
            : "border-border-subtle bg-bg-card",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-lg font-bold text-text-primary">{p.name}</span>
          {me && <span className="text-sm text-text-muted">(ты)</span>}
        </div>
        <div
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-base font-extrabold tabular-nums",
            turn && timeLow
              ? "animate-pulse border-error bg-error/15 text-error"
              : turn
                ? "border-accent bg-accent text-white"
                : "border-border-subtle bg-bg-elevated text-text-secondary",
          )}
        >
          <Clock className="h-4 w-4 shrink-0" />
          <span>{formatChessClock(timeMs)}</span>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
        <div
          style={{ width: `${timePct}%` }}
          className={cn(
            "h-full rounded-full transition-all duration-100",
            timeLow ? "bg-error" : turn ? "bg-accent" : "bg-text-muted/60",
          )}
        />
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-text-secondary">
            Написано слов: <strong className="font-mono text-base text-text-primary">{p.wordsCount}</strong>
          </span>
          {turn ? (
            <span className="text-xs font-semibold text-accent-soft">Время идёт…</span>
          ) : game.phase === "playing" ? (
            <span className="text-xs text-text-muted">Таймер на паузе</span>
          ) : winner ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
              <Trophy className="h-3.5 w-3.5" /> Победитель
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <span className="w-20 shrink-0 text-text-secondary">Попытки</span>
          <div className="flex items-center gap-1">
            {Array.from({ length: MAX_ATTEMPTS }, (_, i) => (
              <span
                key={i}
                className={cn("h-3 w-5 rounded-sm transition-colors", i < p.attemptsLeft ? "bg-accent" : "bg-border-strong/40")}
              />
            ))}
          </div>
          <span className="ml-auto font-mono text-sm font-bold text-text-primary">
            {p.attemptsLeft}/{MAX_ATTEMPTS}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-20 shrink-0 text-text-secondary">Пропуски</span>
          <div className="flex items-center gap-1" role="img" aria-label={`Сердечек: ${p.hearts} из ${MAX_HEARTS}`}>
            {Array.from({ length: MAX_HEARTS }, (_, i) => (
              <Heart
                key={i}
                className={cn(
                  "h-5 w-5 transition-all",
                  i < p.hearts ? "fill-[#e0303a] text-[#e0303a]" : "text-text-faint opacity-40",
                )}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const OUT_LABEL = {
  time: "время вышло",
  attempts: "попытки кончились",
  hearts: "пропуски кончились",
  left: "не в комнате",
} as const;

/** Вся компания в порядке хода: строка на игрока, чтобы и тридцать человек поместились. */
export function ChainPlayerList({
  game,
  players,
  now,
  myId,
  places,
}: {
  game: ChainGameState;
  players: readonly ChainPlayer[];
  now: number;
  myId: string | null;
  /** Показать места: партия окончена. */
  places?: boolean;
}) {
  return (
    <ul aria-label={places ? "Места" : "Кто играет"} className="grid gap-1.5 sm:grid-cols-2" data-testid="chain-players">
      {players.map((p, i) => {
        const turn = isTurn(game, p);
        return (
          <li
            key={p.id}
            aria-current={turn || undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5",
              turn ? "bg-accent text-white" : "bg-bg-elevated text-text-primary",
            )}
          >
            {places && <span className="w-6 shrink-0 text-right text-base font-bold tabular-nums">{i + 1}</span>}
            <span className={cn("shrink-0", p.out !== null && !places && "opacity-40")}>
              <Avatar name={p.name} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className={cn("truncate text-base font-semibold", p.out !== null && !places && "text-text-muted")}>
                {p.name}
                {p.id === myId && " (ты)"}
              </span>
              {!places && (
                <span className={cn("truncate text-sm", turn ? "text-white" : "text-text-secondary")}>
                  {p.out !== null ? OUT_LABEL[p.out] : `попыток ${p.attemptsLeft}, пропусков ${p.hearts}`}
                </span>
              )}
            </span>
            <span className="shrink-0 text-right leading-tight">
              <span className="block text-base font-bold tabular-nums">{wordsLabel(p.wordsCount)}</span>
              {!places && p.out === null && (
                <span className={cn("block text-sm tabular-nums", turn ? "text-white" : "text-text-secondary")}>
                  {formatChessClock(liveTime(game, p, now))}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
