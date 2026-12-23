import { Trophy } from "lucide-react";
import { cn } from "@/shared/lib";
import { Avatar } from "./LobbyParts";

export interface PodiumPlace {
  name: string;
  /** Что под именем: время или очки. */
  note: string;
  me?: boolean;
}

const STEPS = [
  "order-2 h-20 bg-accent text-white",
  "order-1 h-14 bg-accent/20 text-text-primary",
  "order-3 h-10 bg-accent/20 text-text-primary",
];

/** Пьедестал: первое место посередине. Пустые ступеньки показывают, что место свободно. */
export function Podium({ places, steps = 3 }: { places: readonly PodiumPlace[]; steps?: number }) {
  return (
    <ol className="mx-auto flex w-full max-w-md items-end justify-center gap-2" data-testid="podium">
      {STEPS.slice(0, steps).map((step, i) => {
        const place = places[i];
        const [order, height, ...colors] = step.split(" ");
        return (
          <li key={i} className={cn("flex min-w-0 flex-1 flex-col items-center text-center", order)}>
            {i === 0 && <Trophy className="mb-1 h-6 w-6 text-warning" aria-hidden="true" />}
            {place ? (
              <>
                <Avatar name={place.name} size="lg" />
                <span className="mt-1.5 w-full truncate text-base font-bold text-text-primary">
                  {place.name}
                </span>
                <span className="text-sm text-text-secondary tabular-nums">
                  {place.me ? `Ты, ${place.note}` : place.note}
                </span>
              </>
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className="h-10 w-10 rounded-full border-2 border-dashed border-border-strong"
                />
                <span className="mt-1.5 text-sm text-text-secondary">Свободно</span>
              </>
            )}
            <span
              className={cn(
                "mt-2 flex w-full items-center justify-center rounded-t-lg text-2xl font-extrabold tabular-nums",
                height,
                colors,
              )}
            >
              <span className="sr-only">Место </span>
              {i + 1}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
