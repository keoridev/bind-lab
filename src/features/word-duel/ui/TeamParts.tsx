import { cn } from "@/shared/lib";
import { TEAM_BG, TEAM_NAMES, type TeamId, type TeamMap } from "../model/teams";
import { Avatar } from "./LobbyParts";

/** Перетягивание каната: у кого скорость больше, тот отодвигает черту к сопернику. */
export function TeamRope({ scores, mine }: { scores: readonly [number, number]; mine?: TeamId }) {
  const total = scores[0] + scores[1];
  const share = total === 0 ? 50 : Math.min(88, Math.max(12, (scores[0] / total) * 100));
  return (
    <div className="w-full" data-testid="team-rope">
      <div className="flex justify-between text-lg font-bold text-text-primary">
        {TEAM_NAMES.map((name, i) => (
          <span key={name}>
            {name}
            {mine === i && <span className="text-base font-normal text-text-secondary"> (твоя команда)</span>}
          </span>
        ))}
      </div>
      <div className="relative mt-1.5 flex h-14 overflow-hidden rounded-xl text-2xl font-extrabold text-white tabular-nums">
        <span
          className={cn("flex items-center pl-4 transition-[width] duration-500", TEAM_BG[0])}
          style={{ width: `${share}%` }}
        >
          {scores[0]}
        </span>
        <span className="w-1 shrink-0 bg-bg-card" />
        <span className={cn("flex flex-1 items-center justify-end pr-4", TEAM_BG[1])}>{scores[1]}</span>
      </div>
      <p className="mt-1 text-center text-base text-text-secondary">Скорость команды: слова в минуту всех вместе</p>
    </div>
  );
}

/** Две колонки команд: нажатие на имя переводит ребёнка в другую. */
export function TeamPicker({
  players,
  teams,
  onMove,
  onShuffle,
}: {
  players: readonly { id: string; name: string }[];
  teams: TeamMap;
  onMove: (id: string) => void;
  onShuffle: () => void;
}) {
  return (
    <div className="flex flex-col gap-3" data-testid="team-picker">
      <div className="grid grid-cols-2 gap-3">
        {TEAM_NAMES.map((name, i) => {
          const members = players.filter((p) => teams[p.id] === i);
          return (
            <div key={name} className="min-w-0">
              <p className={cn("rounded-lg px-3 py-1.5 text-base font-bold text-white", TEAM_BG[i])}>
                {name}: {members.length}
              </p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {members.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => onMove(p.id)}
                      title={`Перевести в команду «${TEAM_NAMES[i === 0 ? 1 : 0]}»`}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-left text-base font-semibold text-text-primary hover:bg-surface-hover"
                    >
                      <Avatar name={p.name} />
                      <span className="truncate">{p.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-base text-text-secondary">Нажми на имя, чтобы перевести в другую команду.</span>
        <button
          type="button"
          onClick={onShuffle}
          className="min-h-11 cursor-pointer rounded-lg border border-border-strong px-4 text-base font-semibold text-text-primary hover:bg-surface-hover"
        >
          Перемешать
        </button>
      </div>
    </div>
  );
}
