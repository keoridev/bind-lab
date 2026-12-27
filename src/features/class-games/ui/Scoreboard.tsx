import { Avatar } from "@/features/word-duel";
import { cn } from "@/shared/lib";

export interface ScoreRow {
  id: string;
  name: string;
  score: number;
}

/** Счёт комнаты: первые места и всегда ты. */
export function Scoreboard({ rows, myId, limit = rows.length }: { rows: readonly ScoreRow[]; myId: string; limit?: number }) {
  const shown = rows.map((r, i) => ({ ...r, place: i + 1 })).filter((r) => r.place <= limit || r.id === myId);
  return (
    <ol className="grid gap-x-6 gap-y-1 sm:grid-cols-2" data-testid="scoreboard">
      {shown.map((r) => (
        <li
          key={r.id}
          className={cn("flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-lg", r.id === myId && "bg-accent/10 font-bold")}
        >
          <span className="w-7 text-right text-text-secondary tabular-nums">{r.place}</span>
          <Avatar name={r.name} />
          <span className="min-w-0 flex-1 truncate">{r.name}</span>
          <strong className="tabular-nums">{r.score}</strong>
        </li>
      ))}
    </ol>
  );
}
