import { useEffect, useState } from "react";
import { Pencil, RefreshCw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { pointsLabel } from "@/features/word-duel";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import {
  type AdminPlayer,
  type AdminRace,
  deletePlayer,
  deleteRace,
  fetchRaceAdmin,
  type RaceAdminData,
  renameInRace,
  renamePlayer,
  SetupNeededError,
} from "../api/raceAdminApi";
import { RenameForm } from "./RenameForm";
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
  const navigate = useNavigate();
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
    } catch (e) {
      if (e instanceof SetupNeededError) {
        setState({ kind: "setup" });
        return;
      }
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

  const renameOne = (race: AdminRace, playerId: string, from: string, to: string) => {
    const next = to.trim();
    if (!next || next === from) {
      setEditing(null);
      return;
    }
    void run(() => renameInRace(race, playerId, next), `В этой гонке теперь «${next}»`);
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
          <div className="mt-3 text-base text-text-secondary">
            <p>Пока пусто. Игроки появятся после первой гонки:</p>
            <ol className="mt-2 list-decimal pl-6">
              <li>Открой гонку на этом компьютере и нажми «Я веду урок».</li>
              <li>Назови детям 4 цифры с экрана.</li>
              <li>Когда все зайдут, начни гонку.</li>
            </ol>
            <button
              type="button"
              onClick={() => navigate(`${ROUTES.GAMES}?game=race`)}
              className={cn(btnMain, "mt-3")}
            >
              Открыть гонку
            </button>
          </div>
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
        {races.length > 0 && (
          <p className="mt-1 text-base text-text-secondary">
            Два ребёнка с одним именем? Нажми на имя в гонке и добавь букву фамилии: очки разделятся.
          </p>
        )}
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
                  <ol className="mt-1 text-base">
                    {r.results.map((x, i) => {
                      const key = `${r.hostId}-${r.raceId}-${x.id}`;
                      return (
                        <li key={x.id || i} className="flex min-h-9 items-center gap-2">
                          <span className="w-5 shrink-0 text-right text-text-muted tabular-nums">
                            {x.ms === null ? "" : i + 1}
                          </span>
                          {editing === key ? (
                            <RenameForm
                              name={x.name}
                              busy={busy}
                              onSave={(to) => renameOne(r, x.id, x.name, to)}
                              onCancel={() => setEditing(null)}
                            />
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setEditing(key)}
                                title="Исправить имя только в этой гонке"
                                className="min-h-9 min-w-0 cursor-pointer truncate text-left text-text-primary underline decoration-border-strong underline-offset-4 hover:decoration-text-primary"
                              >
                                {x.name}
                              </button>
                              <span className="shrink-0 text-text-secondary">
                                {x.ms === null ? "без финиша" : seconds(x.ms)}
                              </span>
                            </>
                          )}
                        </li>
                      );
                    })}
                  </ol>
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
