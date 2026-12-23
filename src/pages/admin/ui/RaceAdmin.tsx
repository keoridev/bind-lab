import { type FormEvent, useEffect, useState } from "react";
import { Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { pointsLabel } from "@/features/word-duel";
import { cn, PLAYER_NAME_MAX } from "@/shared/lib";
import {
  type AdminPlayer,
  type AdminRace,
  deletePlayer,
  deleteRace,
  fetchRaceAdmin,
  type RaceAdminData,
  renamePlayer,
  SetupNeededError,
} from "../api/raceAdminApi";
import { SetupGuide } from "./SetupGuide";
import { btnIcon, btnMain, btnPlain, panel } from "./styles";

type LoadState =
  | { kind: "loading" }
  | { kind: "setup" }
  | { kind: "error" }
  | { kind: "ready"; data: RaceAdminData };

async function loadState(): Promise<LoadState> {
  try {
    return { kind: "ready", data: await fetchRaceAdmin() };
  } catch (e) {
    return { kind: e instanceof SetupNeededError ? "setup" : "error" };
  }
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const dateFormat = new Intl.DateTimeFormat("ru", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} с`;

/** Общий топ гонок: исправить имя, убрать игрока или целую гонку. */
export function RaceAdmin({ userId }: { userId: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const load = async () => setState(await loadState());

  useEffect(() => {
    let alive = true;
    void loadState().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      setEditing(null);
      await load();
    } catch {
      toast.error("Не получилось. Проверь интернет и попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === "loading") return <p className="p-4 text-text-secondary">Загружаем гонки…</p>;
  if (state.kind === "setup") {
    return (
      <SetupGuide
        userId={userId}
        title="Осталось включить управление гонками"
        onRetry={() => void load()}
      />
    );
  }
  if (state.kind === "error") {
    return (
      <div className={cn(panel, "mx-auto max-w-xl")} role="alert">
        <p className="text-base text-text-primary">Не получилось загрузить гонки. Проверь интернет.</p>
        <button type="button" onClick={() => void load()} className={cn(btnPlain, "mt-3")}>
          <RefreshCw className="h-4 w-4" />
          Повторить
        </button>
      </div>
    );
  }

  const { players, races } = state.data;

  const rename = (player: AdminPlayer, to: string) => {
    const next = to.trim();
    if (!next || next === player.name) {
      setEditing(null);
      return;
    }
    const other = players.find((p) => p !== player && sameName(p.name, next));
    if (
      other &&
      !window.confirm(
        `Имя «${other.name}» уже есть. Очки сложатся, и разделить их обратно не получится. Объединить?`,
      )
    ) {
      return;
    }
    void run(() => renamePlayer(player.name, next), `Теперь это «${next}»`);
  };

  const removePlayer = (player: AdminPlayer) => {
    if (
      window.confirm(
        `Убрать «${player.name}» из всех гонок? Это нельзя отменить. Остальные в этих гонках поднимутся на место выше.`,
      )
    ) {
      void run(() => deletePlayer(player.name), `«${player.name}» больше нет в топе`);
    }
  };

  const removeRace = (race: AdminRace) => {
    if (
      window.confirm(
        `Удалить гонку ${dateFormat.format(new Date(race.playedAt))}? Очки за неё пропадут у всех, отменить нельзя.`,
      )
    ) {
      void run(() => deleteRace(race), "Гонка удалена");
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <section className={panel} aria-labelledby="admin-players">
        <div className="flex items-center justify-between gap-3">
          <h2 id="admin-players" className="text-lg font-bold text-text-primary">
            Игроки за неделю
          </h2>
          <button type="button" onClick={() => void load()} disabled={busy} className={btnPlain}>
            <RefreshCw className="h-4 w-4" />
            Обновить
          </button>
        </div>
        {players.length === 0 ? (
          <p className="mt-3 text-base text-text-secondary">
            Пока пусто. Войди в аккаунт, создай комнату в «Гонке печати» и проведи гонку: игроки
            появятся здесь.
          </p>
        ) : (
          <ol className="mt-3 divide-y divide-border-subtle" data-testid="admin-players">
            {players.map((p, i) => (
              <li key={p.name} className="flex min-h-14 items-center gap-3 py-1.5">
                <span className="w-7 shrink-0 text-right text-text-muted tabular-nums">{i + 1}</span>
                {editing === p.name ? (
                  <RenameForm
                    name={p.name}
                    busy={busy}
                    onSave={(to) => rename(p, to)}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-semibold text-text-primary">{p.name}</div>
                      <div className="text-sm text-text-secondary">
                        {pointsLabel(p.points)}, побед: {p.wins}, гонок: {p.races}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setEditing(p.name)}
                      aria-label={`Исправить имя ${p.name}`}
                      title="Исправить имя"
                      className={btnIcon}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => removePlayer(p)}
                      aria-label={`Убрать ${p.name}`}
                      title="Убрать из топа"
                      className={btnIcon}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className={panel} aria-labelledby="admin-races">
        <h2 id="admin-races" className="text-lg font-bold text-text-primary">
          Последние гонки
        </h2>
        {races.length === 0 ? (
          <p className="mt-3 text-base text-text-secondary">Гонок ещё не было.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle" data-testid="admin-races">
            {races.map((r) => (
              <li key={`${r.hostId}-${r.raceId}`} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-base font-semibold text-text-primary">
                    {dateFormat.format(new Date(r.playedAt))}
                  </div>
                  <p className="text-sm break-words text-text-secondary">
                    {r.results
                      .map((x, i) =>
                        x.ms === null ? `${x.name} (без финиша)` : `${i + 1}. ${x.name}, ${seconds(x.ms)}`,
                      )
                      .join("; ")}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeRace(r)}
                  aria-label={`Удалить гонку ${dateFormat.format(new Date(r.playedAt))}`}
                  title="Удалить гонку"
                  className={btnIcon}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

interface RenameFormProps {
  name: string;
  busy: boolean;
  onSave: (to: string) => void;
  onCancel: () => void;
}

function RenameForm({ name, busy, onSave, onCancel }: RenameFormProps) {
  const [value, setValue] = useState(name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(value);
  };
  return (
    <form onSubmit={submit} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <input
        autoFocus
        value={value}
        maxLength={PLAYER_NAME_MAX}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
        }}
        aria-label="Новое имя"
        className="h-10 min-w-32 flex-1 rounded-lg border border-border-strong bg-bg-primary px-3 text-base text-text-primary"
      />
      <button type="submit" disabled={busy || !value.trim()} className={btnMain}>
        Сохранить
      </button>
      <button type="button" onClick={onCancel} className={btnPlain}>
        Отмена
      </button>
    </form>
  );
}
