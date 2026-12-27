import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Eye, Play, RotateCcw, Users, Wifi } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useSessionStore } from "@/entities/session";
import {
  BannedList,
  generateRoomCode,
  isValidRoomCode,
  KickButton,
  KickPanel,
  normalizeRoomCode,
  PlayerChip,
} from "@/features/word-duel";
import { createFreeRoomCode, findRoom, isSupabaseConfigured } from "@/shared/api";
import { bigParty, cn, dedupePlayerNames, forgetSeat, readOpenGame, soundSynth, useCalmSpace, useOpenGame } from "@/shared/lib";
import { ConnectionHelp } from "@/shared/ui";
import { type ClassRound, finalSpreadMs } from "../model/classRoom";
import { CLASS_GAME_META, CLASS_GAMES, type ClassGameId, isClassGame, treeGoal } from "../model/games";
import { newSeed } from "../model/random";
import { COUNTDOWN_MS, useClassRoom } from "../model/useClassRoom";
import { countOnce } from "../model/roundSave";
import { usePlayerName } from "../model/usePlayerName";
import { NameField } from "./NameField";
import { BIG_BUTTON, PLAIN_BUTTON, SMALL_BUTTON, Steps } from "./parts";
import { RoundResult } from "./RoundResult";
import { RoundView } from "./RoundView";
import { type ScoreRow, Scoreboard } from "./Scoreboard";

type BestKey = "wordsBest" | "snowBest" | "typoBest" | "keysBest" | "snowmanBest";

function Picture({ game, className }: { game: ClassGameId; className: string }) {
  return <img src={CLASS_GAME_META[game].picture} alt="" className={cn("shrink-0", className)} />;
}

interface Solo {
  game: ClassGameId;
  round: ClassRound;
  score: number;
}
/** Номер игрока в одиночной игре: он один и тот же, поэтому после F5 найдётся и сам раунд. */
const SOLO_ID = "solo";

/** Обновили страницу посреди игры: продолжаем, а время без страницы не считаем. */
function keptSolo(game: ClassGameId): Solo | null {
  const kept = readOpenGame<Solo & { elapsedMs: number }>(`solo:${game}`);
  if (!kept) return null;
  const { round, score, elapsedMs } = kept.data;
  return { game, score, round: { ...round, startedAtMs: Date.now() - elapsedMs } };
}

/** Шесть игр: каждую можно пройти одному или всем классом. Комната одна на все игры. */
export function ClassGames() {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("game");
  const picked: ClassGameId = isClassGame(param) ? param : "tree";
  const [linkRoom] = useState(() => normalizeRoomCode(searchParams.get("room") ?? ""));
  const leaveRef = useRef<() => void>(() => {});
  const room = useClassRoom(linkRoom, () => {
    leaveRef.current();
    toast.info("Ведущий убрал тебя из комнаты. Войти снова можно, когда он тебя вернёт");
  });
  const { open } = room;
  const field = usePlayerName();
  const [checking, setChecking] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [solo, setSolo] = useState<Solo | null>(() => (linkRoom ? null : keptSolo(picked)));
  useOpenGame(() =>
    solo && !room.code
      ? { place: `solo:${solo.game}`, data: { ...solo, elapsedMs: Date.now() - solo.round.startedAtMs } }
      : null,
  );

  const enter = useCallback(
    (code: string, nick: string, host: boolean, game?: ClassGameId) => {
      open(code, nick, host, game);
      setSearchParams({ game: "class", room: code });
    },
    [open, setSearchParams],
  );

  const join = useCallback(
    async (nick: string) => {
      if (!isValidRoomCode(linkRoom)) {
        setJoinError("В ссылке нет кода комнаты. Введи цифры на странице «Игры».");
        return;
      }
      setChecking(true);
      const found = await findRoom(linkRoom);
      setChecking(false);
      if (found.checked && found.kind === null) {
        forgetSeat(linkRoom);
        setJoinError(`Комнаты ${linkRoom} уже нет. Спроси у ведущего новый код.`);
      } else if (found.kind !== null && found.kind !== "class") setSearchParams({ game: found.kind, room: linkRoom });
      else enter(linkRoom, nick, false);
    },
    [linkRoom, enter, setSearchParams],
  );

  // Открыли по ссылке, по коду или обновили страницу
  const autoRef = useRef(false);
  const { returning } = room;
  const named = field.name;
  const [firstName] = useState(named);
  useEffect(() => {
    if (autoRef.current || !linkRoom || !firstName || !isSupabaseConfigured) return;
    autoRef.current = true;
    const id = window.setTimeout(() => (returning ? enter(linkRoom, firstName, false) : void join(firstName)), 0);
    return () => window.clearTimeout(id);
  }, [linkRoom, firstName, returning, enter, join]);

  const create = async () => {
    const nick = field.check();
    if (!nick) return;
    if (!isSupabaseConfigured) {
      toast.error("Для игры классом нужен интернет и настроенная база");
      return;
    }
    setChecking(true);
    const code = await createFreeRoomCode(generateRoomCode);
    setChecking(false);
    enter(code, nick, true, picked);
  };

  const leave = () => {
    room.leave();
    setSearchParams({});
  };
  useEffect(() => {
    leaveRef.current = leave;
  });

  const names = useMemo(() => dedupePlayerNames(room.peers), [room.peers]);
  const myId = room.myId;
  const me = room.peers.find((p) => p.id === myId);
  const myName = names[myId] ?? field.name;
  const players = room.peers.filter((p) => !p.spectator);

  const active = room.code ? room.state.round && { ...room.state, round: room.state.round } : solo;
  // Начался выбор игры: показываем его с начала страницы
  const choosing = active === null;
  useEffect(() => {
    if (choosing) document.documentElement.scrollTop = 0;
  }, [choosing]);
  const rows = useMemo<ScoreRow[]>(() => {
    if (!room.code) return solo ? [{ id: SOLO_ID, name: "", score: solo.score }] : [];
    const out = new Set(room.banned.map((b) => b.id));
    const ids = new Set([...room.peers.filter((p) => !p.spectator).map((p) => p.id), ...Object.keys(room.scores)]);
    return [...ids]
      .filter((id) => !out.has(id))
      .map((id) => ({ id, name: names[id] ?? room.names[id] ?? "Игрок", score: room.scores[id] ?? 0 }))
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  }, [room.code, room.peers, room.scores, room.names, room.banned, names, solo]);
  const total = rows.reduce((sum, r) => sum + r.score, 0);

  if (!room.code && linkRoom && searchParams.get("room")) {
    return (
      <form
        className="mx-auto flex w-full max-w-lg flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          const nick = field.check();
          if (nick) void join(nick);
        }}
      >
        <h1 className="text-3xl font-extrabold">Комната {linkRoom}</h1>
        {joinError ? (
          <>
            <p role="alert" className="text-lg font-semibold text-error">{joinError}</p>
            <button type="button" onClick={() => setSearchParams({})} className={PLAIN_BUTTON}>
              Ко всем играм
            </button>
          </>
        ) : checking ? (
          <p role="status" className="text-lg text-text-secondary">Заходим в комнату…</p>
        ) : (
          <>
            <NameField field={field} />
            <button type="submit" className={BIG_BUTTON}>Войти</button>
          </>
        )}
      </form>
    );
  }

  const bar = room.code && (
    <div className="flex flex-wrap items-center justify-between gap-2 text-lg">
      <span>
        Комната <strong className="tabular-nums">{room.code}</strong>, играют: {players.length}
      </span>
      <span className="flex gap-2">
        {room.leading && active && (
          <button type="button" onClick={() => room.pick(room.state.game)} className={SMALL_BUTTON}>
            Другая игра
          </button>
        )}
        <button type="button" onClick={leave} className={SMALL_BUTTON}>Выйти</button>
      </span>
    </div>
  );
  const help = room.code && !room.connected && (
    <ConnectionHelp reason={room.reason} onRetry={() => open(room.code, field.name, room.leading, room.state.game)} />
  );
  const kickPanel = room.code && room.leading && (
    <KickPanel
      people={room.peers.filter((p) => p.id !== myId).map((p) => ({ id: p.id, name: names[p.id] ?? p.name }))}
      banned={room.banned}
      onKick={room.kick}
      onReturn={room.unkick}
    />
  );

  if (active) {
    const { game, round } = active;
    const start = () => {
      if (room.code) room.start();
      else setSolo({ game, round: soloRound(), score: 0 });
    };
    return (
      <div className="flex flex-col gap-4">
        {bar}
        {help}
        <PlayedRound
          key={round.id}
          game={game}
          round={round}
          playerId={room.code ? myId : SOLO_ID}
          rows={rows}
          total={total}
          together={Boolean(room.code)}
          watching={Boolean(me?.spectator)}
          stopped={game === "tree" && room.doneRound === round.id}
          onScore={(n, final) => {
            if (room.code) room.score(n, myName, final);
            else setSolo((s) => (s?.round.id === round.id ? { ...s, score: n } : s));
          }}
          buttons={
            room.code && !room.leading ? (
              <p className="text-lg text-text-secondary">
                Ждём, что дальше выберет {room.leader ? (names[room.leader.id] ?? room.leader.name) : "ведущий"}.
              </p>
            ) : (
              <>
                <button type="button" onClick={start} className={BIG_BUTTON}>
                  <RotateCcw className="h-5 w-5" /> Ещё раз
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (room.code) room.pick(game);
                    else setSearchParams({});
                  }}
                  className={PLAIN_BUTTON}
                >
                  Другая игра
                </button>
              </>
            )
          }
        />
        {kickPanel}
      </div>
    );
  }

  if (!room.code) {
    const meta = CLASS_GAME_META[picked];
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-7">
        <header className="flex items-center gap-4">
          <Picture game={picked} className="h-20 w-20 sm:h-28 sm:w-28" />
          <div>
            <h1 className="text-3xl font-extrabold sm:text-4xl">{meta.title}</h1>
            <p className="mt-1 text-lg text-text-secondary">{meta.short}</p>
          </div>
        </header>
        <Steps steps={meta.steps} />
        <button
          type="button"
          onClick={() => setSolo({ game: picked, round: soloRound(), score: 0 })}
          className={cn(BIG_BUTTON, "w-full text-xl")}
        >
          <Play className="h-6 w-6" /> Играть одному
        </button>
        <section className="flex flex-col gap-4 border-t border-border-strong pt-6">
          <div>
            <h2 className="text-2xl font-extrabold">Вместе с классом</h2>
            <p className="mt-1 text-lg text-text-secondary">
              Создай комнату и назови остальным 4 цифры. Игры потом можно менять, заходить заново не нужно.
            </p>
          </div>
          <NameField field={field} />
          <button type="button" onClick={() => void create()} disabled={checking} className={PLAIN_BUTTON}>
            <Users className="h-5 w-5" /> {checking ? "Создаём…" : "Создать комнату"}
          </button>
        </section>
      </div>
    );
  }

  // Комната ждёт начала
  const meta = CLASS_GAME_META[room.state.game];
  const leaderName = room.leader ? (names[room.leader.id] ?? room.leader.name) : "ведущий";
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/games?game=class&room=${room.code}`);
      toast.success("Ссылка скопирована");
    } catch {
      toast.info(`Код комнаты: ${room.code}`);
    }
  };
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      {room.leading ? (
        <header className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-lg font-bold">Назови эти цифры классу</h1>
          <p className="text-6xl font-extrabold tracking-[0.15em] tabular-nums sm:text-8xl" data-testid="room-code">
            {room.code}
          </p>
          <p className="text-lg text-text-secondary">Дети жмут «Игры» и вводят их сверху.</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => void copyLink()} className={SMALL_BUTTON}>
              <Copy className="h-4 w-4" /> Скопировать ссылку
            </button>
            <button type="button" onClick={leave} className={SMALL_BUTTON}>Выйти</button>
          </div>
        </header>
      ) : (
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold">Ты в комнате {room.code}</h1>
            <p role="status" className="mt-1 text-xl text-text-secondary">
              Ждём, когда {leaderName} нажмёт «Начать».
            </p>
          </div>
          <button type="button" onClick={leave} className={SMALL_BUTTON}>Выйти</button>
        </header>
      )}
      {help}

      {room.leading && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold">Во что играем?</h2>
          <div role="group" aria-label="Во что играем" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CLASS_GAMES.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={room.state.game === id}
                onClick={() => room.pick(id)}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl border-2 p-2.5 text-left text-base leading-tight font-bold",
                  room.state.game === id ? "border-accent bg-accent/10" : "border-border-subtle bg-bg-card hover:border-border-strong",
                )}
              >
                <Picture game={id} className="h-11 w-11" />
                {CLASS_GAME_META[id].title}
              </button>
            ))}
          </div>
        </section>
      )}

      {room.leading && (
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => room.start()}
            disabled={players.length === 0 || !room.connected}
            className={cn(BIG_BUTTON, "w-full text-xl")}
          >
            <Play className="h-6 w-6" /> {players.length === 0 ? "Ждём игроков" : `Начать, играют: ${players.length}`}
          </button>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-lg">
            <input
              type="checkbox"
              checked={Boolean(me?.spectator)}
              onChange={(e) => room.setSpectator(e.target.checked)}
              className="h-5 w-5 cursor-pointer accent-[var(--bl-accent)]"
            />
            <Eye className="h-5 w-5" /> Я веду урок и только смотрю
          </label>
        </div>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="flex items-center gap-3 text-xl font-extrabold">
          {!room.leading && <Picture game={room.state.game} className="h-14 w-14" />}
          {room.leading ? "Как играть" : `Сейчас будет «${meta.title}»`}
        </h2>
        <Steps steps={meta.steps} />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">В комнате: {players.length}</h2>
          {room.connected && (
            <span className="inline-flex items-center gap-1.5 text-base text-success">
              <Wifi className="h-4 w-4" /> на связи
            </span>
          )}
        </div>
        <ul className="grid gap-2 sm:grid-cols-2" data-testid="lobby-players">
          {players.map((p) => (
            <PlayerChip
              key={p.id}
              name={names[p.id] ?? p.name}
              you={p.id === myId}
              host={p.id === room.leader?.id}
              action={
                room.leading && p.id !== myId && <KickButton name={names[p.id] ?? p.name} onKick={() => room.kick(p.id)} />
              }
            />
          ))}
        </ul>
        {room.leading && <BannedList people={room.banned} onReturn={room.unkick} />}
      </section>
    </div>
  );
}

function soloRound(): ClassRound {
  const id = newSeed();
  return { id, seed: id, startedAtMs: Date.now() + COUNTDOWN_MS, goal: treeGoal(1) };
}

interface PlayedRoundProps {
  game: ClassGameId;
  round: ClassRound;
  playerId: string;
  rows: readonly ScoreRow[];
  total: number;
  together: boolean;
  watching: boolean;
  /** Ёлку уже нарядили: это видно по сообщению от другого игрока. */
  stopped: boolean;
  onScore: (score: number, final: boolean) => void;
  buttons: React.ReactNode;
}

/** Раунд от отсчёта до итогов. */
function PlayedRound({ game, round, playerId, rows, total, together, watching, stopped, onScore, buttons }: PlayedRoundProps) {
  const endsAt = round.startedAtMs + CLASS_GAME_META[game].seconds * 1000;
  const [timeOver, setTimeOver] = useState(() => Date.now() >= endsAt);
  /** Раунд закончился при мне, а не до того, как я открыл страницу. */
  const [witnessed] = useState(!timeOver);
  const [counting, setCounting] = useState(false);
  const [record, setRecord] = useState<"new" | number | null>(null);
  const recordGame = useSessionStore((s) => s.recordGame);
  const over = timeOver || stopped || (game === "tree" && total >= round.goal);
  useCalmSpace(over);
  const mine = rows.find((r) => r.id === playerId)?.score ?? 0;

  useEffect(() => {
    const id = window.setTimeout(() => setTimeOver(true), Math.max(0, endsAt - Date.now()));
    return () => window.clearTimeout(id);
  }, [endsAt]);

  const recorded = useRef(false);
  const treeDone = game === "tree" && over && witnessed && !watching && total >= round.goal;
  useEffect(() => {
    if (treeDone && countOnce(`${round.id}:${playerId}:tree`)) recordGame({ treesDone: 1 });
  }, [treeDone, round.id, playerId, recordGame]);

  // Последние значения для итогов: сам итог подводится один раз
  const latest = useRef({ rows, total, mine, onScore });
  useEffect(() => {
    latest.current = { rows, total, mine, onScore };
  });
  useEffect(() => {
    if (!over || !witnessed) return;
    const score = latest.current.mine;
    let before: "new" | number | null = null;
    if (!watching) {
      latest.current.onScore(score, true);
      // Свой счёт уже известен: записываем сразу, пока ведущий не начал новую игру
      if (!recorded.current) {
        recorded.current = true;
        if (game === "tree") {
          if (countOnce(`${round.id}:${playerId}:toys`)) recordGame({ treeToys: score });
        } else {
          const key = `${game}Best` as BestKey;
          const best = useSessionStore.getState().gameStats[key];
          before = score > best ? "new" : best;
          recordGame({ [key]: score });
        }
      }
    }
    // Последние очки остальных ещё в пути
    const wait = together ? finalSpreadMs(latest.current.rows.length + 1) + 800 : 0;
    const begin = window.setTimeout(() => {
      setCounting(wait > 0);
      if (before !== null) setRecord(before);
    }, 0);
    const id = window.setTimeout(() => {
      setCounting(false);
      const now = latest.current;
      const full = game === "tree" && now.total >= round.goal;
      const first = together && now.rows.length > 1 && now.rows[0].score > 0 && now.rows[0].score === now.mine;
      if (full || (game !== "tree" && !watching && first)) {
        soundSynth.playFanfare();
        bigParty();
      }
    }, wait + 1);
    return () => {
      window.clearTimeout(begin);
      window.clearTimeout(id);
    };
  }, [over, witnessed, watching, together, game, round.goal, round.id, playerId, recordGame]);

  if (over) {
    return (
      <RoundResult
        game={game}
        round={round}
        rows={rows}
        playerId={playerId}
        together={together}
        counting={counting}
        record={record}
      >
        {buttons}
      </RoundResult>
    );
  }
  return (
    <>
      <RoundView
        game={game}
        round={round}
        playerId={playerId}
        watching={watching}
        total={total}
        onScore={(n) => onScore(n, false)}
      />
      {together && game !== "tree" && (
        <section className="border-t border-border-subtle pt-3">
          <h2 className="mb-1 text-lg font-bold">Счёт</h2>
          <Scoreboard rows={rows} myId={playerId} limit={watching ? undefined : 6} />
        </section>
      )}
    </>
  );
}
