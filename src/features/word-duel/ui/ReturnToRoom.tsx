import { useState } from "react";
import { DoorOpen } from "lucide-react";
import { lastSeat, type RoomGame } from "@/shared/lib";

const GAME: Record<RoomGame, string> = {
  race: "«Гонка печати»",
  chain: "«Цепочка слов»",
  party: "«Цепочка классом»",
  class: "игры классом",
};

/** Вкладка закрылась или пропал интернет: код вспоминать не нужно. */
export function ReturnToRoom({ onReturn }: { onReturn: (game: RoomGame, room: string) => void }) {
  const [seat] = useState(lastSeat);
  if (!seat) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-strong bg-bg-card px-4 py-3">
      <p className="text-base text-text-primary">
        Твоя последняя комната <strong className="tabular-nums">{seat.room}</strong>, {GAME[seat.game]}
      </p>
      <button
        type="button"
        onClick={() => onReturn(seat.game, seat.room)}
        className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 text-base font-bold text-white hover:bg-accent-hover"
      >
        <DoorOpen className="h-5 w-5" /> Вернуться
      </button>
    </div>
  );
}
