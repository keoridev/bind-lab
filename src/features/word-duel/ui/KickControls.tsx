import { UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/shared/lib";
import { Avatar } from "./LobbyParts";

/** Кнопка ведущего. Первое нажатие спрашивает, второе убирает: случайно никого не выгнать. */
export function KickButton({ name, onKick }: { name: string; onKick: () => void }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const id = window.setTimeout(() => setAsking(false), 4000);
    return () => window.clearTimeout(id);
  }, [asking]);
  return (
    <button
      type="button"
      aria-label={asking ? `Точно убрать игрока ${name}?` : `Убрать игрока ${name}`}
      onClick={() => (asking ? onKick() : setAsking(true))}
      className={cn(
        "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-sm font-semibold",
        asking
          ? "border-accent bg-accent text-white hover:bg-accent-hover"
          : "border-border-subtle bg-bg-card text-text-primary hover:border-border-strong hover:bg-surface-hover",
      )}
    >
      <UserMinus className="h-4 w-4" />
      {asking ? "Точно?" : "Убрать"}
    </button>
  );
}

/** Во время игры: свёрнутый список, чтобы убрать того, кто завис или мешает. */
export function KickPanel({
  people,
  onKick,
}: {
  people: readonly { id: string; name: string }[];
  onKick: (id: string) => void;
}) {
  if (people.length === 0) return null;
  return (
    <details className="rounded-xl border border-border-subtle bg-bg-card px-4 py-3">
      <summary className="cursor-pointer text-base font-semibold text-text-primary">Убрать игрока из комнаты</summary>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {people.map((p) => (
          <li key={p.id} className="flex items-center gap-2.5 rounded-lg bg-bg-elevated px-2.5 py-1.5">
            <Avatar name={p.name} />
            <span className="min-w-0 flex-1 truncate text-base font-semibold">{p.name}</span>
            <KickButton name={p.name} onKick={() => onKick(p.id)} />
          </li>
        ))}
      </ul>
    </details>
  );
}
