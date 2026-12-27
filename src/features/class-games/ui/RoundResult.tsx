import type { ReactNode } from "react";
import { commonNouns } from "@/features/word-chain";
import { Podium } from "@/features/word-duel";
import { baseWord, missedWords } from "../model/anagram";
import type { ClassRound } from "../model/classRoom";
import { CLASS_GAME_META, type ClassGameId, countLabel } from "../model/games";
import { readRound } from "../model/roundSave";
import { type ScoreRow, Scoreboard } from "./Scoreboard";
import { ClassTree } from "./TreeGame";

interface RoundResultProps {
  game: ClassGameId;
  round: ClassRound;
  rows: readonly ScoreRow[];
  playerId: string;
  /** Играют в комнате: есть с кем сравнить. */
  together: boolean;
  /** Последние очки ещё в пути. */
  counting: boolean;
  record: "new" | number | null;
  children: ReactNode;
}

export function RoundResult({ game, round, rows, playerId, together, counting, record, children }: RoundResultProps) {
  const { unit } = CLASS_GAME_META[game];
  const total = rows.reduce((sum, r) => sum + r.score, 0);
  const mine = rows.find((r) => r.id === playerId);
  const place = rows.findIndex((r) => r.id === playerId) + 1;
  const best = rows[0]?.score ?? 0;
  const winners = rows.filter((r) => r.score === best && best > 0);
  const found = game === "words" ? (readRound<{ found: string[] }>(`${round.id}:${playerId}`)?.data.found ?? []) : [];
  const missed = game === "words" ? missedWords(baseWord(round.seed), found, commonNouns()).slice(0, 10) : [];

  let title = "Время вышло";
  if (game === "tree") title = total >= round.goal ? "Ёлка наряжена!" : counting ? "Считаем игрушки…" : "Время вышло";
  else if (counting) title = "Считаем очки класса…";
  else if (together && winners.length > 1) title = winners.some((w) => w.id === playerId) ? "Ничья, и ты среди первых!" : "Ничья!";
  else if (together && winners.length === 1) title = winners[0].id === playerId ? "Победа! Ты на первом месте" : `Побеждает ${winners[0].name}`;

  return (
    <section className="flex flex-col items-center gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 text-center" data-testid="round-result">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      {game === "tree" ? (
        <>
          <ClassTree toys={total} goal={round.goal} className="mx-auto max-h-[38vh]" />
          <p className="text-xl">
            {together ? "Вместе" : "Всего"}: {countLabel(total, unit)}
            {total < round.goal && ` из ${round.goal}. До звезды осталось ${round.goal - total}!`}
          </p>
        </>
      ) : together ? (
        counting ? (
          mine && <p className="text-3xl font-extrabold text-accent-soft">У тебя {countLabel(mine.score, unit)}</p>
        ) : (
          <Podium
            steps={Math.min(3, Math.max(1, rows.length))}
            places={rows.slice(0, 3).map((r) => ({ name: r.name, note: countLabel(r.score, unit), me: r.id === playerId }))}
          />
        )
      ) : (
        <p className="text-6xl font-extrabold text-accent-soft tabular-nums">{countLabel(mine?.score ?? 0, unit)}</p>
      )}
      {record === "new" && <p className="text-xl font-bold">Это твой новый рекорд!</p>}
      {typeof record === "number" && record > 0 && <p className="text-lg text-text-secondary">Твой рекорд: {record}</p>}
      {together && game !== "tree" && !counting && place > 3 && mine && (
        <p className="text-lg">
          Твоё место: {place} из {rows.length}, {countLabel(mine.score, unit)}
        </p>
      )}
      {together && (game === "tree" || rows.length > 3) && !counting && (
        <div className="w-full text-left">
          <Scoreboard rows={rows} myId={playerId} />
        </div>
      )}
      {missed.length > 0 && (
        <p className="text-lg text-text-secondary">
          Ещё можно было собрать: <strong className="text-text-primary">{missed.join(", ")}</strong>
        </p>
      )}
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </section>
  );
}
