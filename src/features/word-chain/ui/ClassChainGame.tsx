import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Eye, Play, RotateCcw, Users, Wifi } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { useSessionStore } from "@/entities/session";
import {
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  BannedList,
  KickButton,
  KickPanel,
  PlayerChip,
  Podium,
  ROOM_CODE_LENGTH,
  Segmented,
} from "@/features/word-duel";
import { createFreeRoomCode, findRoom, isSupabaseConfigured } from "@/shared/api";
import {
  activeProfile,
  bigParty,
  cleanPlayerName,
  cn,
  dedupePlayerNames,
  isRealPlayerName,
  PLAYER_NAME_MAX,
  forgetSeat,
  readSharedNick,
  soundSynth,
  useTypeAnywhere,
  writeSharedNick,
} from "@/shared/lib";
import { ConnectionHelp } from "@/shared/ui";
import { type ChainCategory, loadExtendedRussianDictionary } from "../model/dictionary";
import { wordsLabel } from "../model/labels";
import {
  activeParty,
  alivePlayers,
  PARTY_LIVES_OPTIONS,
  PARTY_MIN_PLAYERS,
  PARTY_TURN_OPTIONS,
  partyPlaces,
  partyWordProblem,
  turnLimitMs,
  upcoming,
} from "../model/partyEngine";
import { usePartyRoom } from "../model/usePartyRoom";
import { AwayNote } from "./AwayNote";
import { CategoryPicker } from "./ChainSettings";
import { PartyRing } from "./PartyRing";

const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function livesLabel(n: number): string {
  return n === 1 ? "1 жизнь" : `${n} жизни`;
}

/** Цепочка слов всем классом: ходят по кругу, последний оставшийся побеждает. */
export function ClassChainGame() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [linkRoom] = useState(() => normalizeRoomCode(searchParams.get("room") ?? ""));
  const leaveRef = useRef<() => void>(() => {});
  const room = usePartyRoom(linkRoom, () => {
    leaveRef.current();
    toast.info("Ведущий убрал тебя из комнаты. Войти снова можно, когда он тебя вернёт");
  });
  const { state, myId, leading, open, peers } = room;

  const [name, setName] = useState(() => cleanPlayerName(readSharedNick()));
  const [nameError, setNameError] = useState(false);
  const [codeInput, setCodeInput] = useState(linkRoom);
  const [codeError, setCodeError] = useState("");
  const [checking, setChecking] = useState(false);
  const [category, setCategory] = useState<ChainCategory>("all");
  const [turnSec, setTurnSec] = useState<number>(15);
  const [lives, setLives] = useState<number>(1);
  const [spectating, setSpectating] = useState(false);

  useEffect(() => {
    void loadExtendedRussianDictionary();
  }, []);

  const checkName = useCallback((): string | null => {
    if (!isRealPlayerName(name)) {
      setNameError(true);
      document.getElementById("party-name")?.focus();
      return null;
    }
    if (!isSupabaseConfigured) {
      toast.error("Для игры классом нужен интернет и настроенная база");
      return null;
    }
    return cleanPlayerName(name);
  }, [name]);

  const enter = useCallback(
    (code: string, nick: string, asHost: boolean) => {
      open(code, nick, asHost);
      setSearchParams({ game: "party", room: code });
    },
    [open, setSearchParams],
  );

  const join = useCallback(
    async (raw: string) => {
      const nick = checkName();
      if (!nick) return;
      const code = normalizeRoomCode(raw);
      if (!isValidRoomCode(code)) {
        setCodeError(`Код — ${ROOM_CODE_LENGTH} цифры, например 4821`);
        return;
      }
      setChecking(true);
      const found = await findRoom(code);
      setChecking(false);
      if (found.checked && found.kind === null) {
        forgetSeat(code);
        setCodeError(`Комнаты ${code} нет. Проверь цифры у ведущего.`);
        return;
      }
      if (found.kind !== null && found.kind !== "party") {
        toast.info("Это комната другой игры — открываю её");
        setSearchParams({ game: found.kind, room: code });
        return;
      }
      enter(code, nick, false);
    },
    [checkName, enter, setSearchParams],
  );

  const create = async () => {
    const nick = checkName();
    if (!nick) return;
    setChecking(true);
    const code = await createFreeRoomCode(generateRoomCode);
    setChecking(false);
    enter(code, nick, true);
  };

  // Открыли по ссылке или обновили страницу
  const autoRef = useRef(false);
  useEffect(() => {
    if (autoRef.current || !linkRoom || !isRealPlayerName(name) || !isSupabaseConfigured) return;
    autoRef.current = true;
    const id = window.setTimeout(
      () => (room.returning ? enter(linkRoom, cleanPlayerName(name), false) : void join(linkRoom)),
      0,
    );
    return () => window.clearTimeout(id);
  }, [linkRoom, name, room.returning, enter, join]);

  const names = useMemo(() => dedupePlayerNames(peers), [peers]);
  const players = peers.filter((p) => !p.spectator);

  // Наклейки и праздник: только если партия закончилась на глазах
  const recordGame = useSessionStore((s) => s.recordGame);
  const wasPlaying = useRef(false);
  const iReturned = state.last?.kind === "back" && state.last.playerId === myId;
  useEffect(() => {
    if (iReturned) recordGame({ comebacks: 1 });
  }, [iReturned, recordGame]);
  useEffect(() => {
    if (state.phase === "finished" && wasPlaying.current) {
      const me = state.players.find((p) => p.id === myId);
      const won = me?.outOrder === null;
      if (me) recordGame({ chainWords: me.words, classWins: won ? 1 : 0 });
      if (won) {
        soundSynth.playFanfare();
        bigParty();
      }
    }
    wasPlaying.current = state.phase === "playing";
  }, [state, myId, recordGame]);

  const start = () => {
    if (players.length < PARTY_MIN_PLAYERS) return;
    room.start({ category, turnMs: turnSec * 1000, lives }, names);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/games?game=party&room=${room.code}`);
      toast.success("Ссылка скопирована");
    } catch {
      toast.info(`Код комнаты: ${room.code}`);
    }
  };

  const leave = () => {
    room.leave();
    setSpectating(false);
    setSearchParams({ game: "party" });
  };
  useEffect(() => {
    leaveRef.current = leave;
  });

  if (!room.code) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <Intro />
        <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="party-name" className="text-base font-semibold">
              Как тебя зовут?
            </label>
            <input
              id="party-name"
              type="text"
              value={name}
              maxLength={PLAYER_NAME_MAX}
              autoComplete="off"
              placeholder="Напиши своё имя"
              aria-invalid={nameError}
              readOnly={Boolean(activeProfile()?.studentId)}
              onChange={(e) => {
                setName(e.target.value);
                setNameError(false);
                writeSharedNick(cleanPlayerName(e.target.value));
              }}
              className={cn(
                "h-12 w-full rounded-xl border-2 bg-bg-elevated px-4 text-lg font-semibold placeholder:font-normal placeholder:text-text-faint focus:outline-none",
                nameError ? "border-error" : "border-border-subtle focus:border-accent",
              )}
            />
            {nameError && <p className="text-base text-error">Напиши имя, чтобы все знали, чей ход.</p>}
          </div>
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void join(codeInput);
            }}
          >
            <label htmlFor="party-code" className="text-base font-semibold">
              Введи 4 цифры от ведущего
            </label>
            <div className="flex gap-2">
              <input
                id="party-code"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="0000"
                value={codeInput}
                onChange={(e) => {
                  setCodeInput(normalizeRoomCode(e.target.value));
                  setCodeError("");
                }}
                className="h-14 min-w-0 flex-1 rounded-xl border-2 border-border-subtle bg-bg-elevated px-3 text-center text-3xl font-bold tracking-[0.3em] tabular-nums placeholder:text-text-faint focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={codeInput.length < ROOM_CODE_LENGTH || checking}
                className="h-14 cursor-pointer rounded-xl bg-accent px-6 text-lg font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                {checking ? "Ищу…" : "Войти"}
              </button>
            </div>
            {codeError && (
              <p role="alert" className="text-base font-semibold text-error">
                {codeError}
              </p>
            )}
          </form>
          <button
            type="button"
            onClick={() => void create()}
            disabled={checking}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-bg-elevated px-4 text-base font-semibold hover:bg-surface-hover"
          >
            <Users className="h-5 w-5" /> Создать комнату для класса
          </button>
        </section>
      </div>
    );
  }

  const roomBar = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-base text-text-secondary">
      <span>
        Комната <strong className="text-text-primary tabular-nums">{room.code}</strong>
      </span>
      <span className="flex gap-2">
        {leading && state.phase === "playing" && (
          <button type="button" onClick={room.toLobby} className={SMALL_BUTTON}>
            Закончить игру
          </button>
        )}
        <button type="button" onClick={leave} className={SMALL_BUTTON}>
          Выйти
        </button>
      </span>
    </div>
  );
  const help = !room.connected && (
    <ConnectionHelp reason={room.reason} onRetry={() => open(room.code, cleanPlayerName(name), leading)} />
  );

  if (state.phase === "lobby") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
        <Intro />
        <section className="flex flex-col gap-6 rounded-2xl border border-border-subtle bg-bg-card p-5">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="text-base text-text-secondary">Код комнаты</span>
            <span className="text-6xl font-extrabold tracking-[0.15em] tabular-nums sm:text-7xl" data-testid="room-code">
              {room.code}
            </span>
            <p className="max-w-md text-base text-text-secondary">
              {leading
                ? "Назови эти цифры детям. Они жмут «Игры», пишут имя и вводят код сверху."
                : `Ждём, пока ${room.leader?.name ?? "ведущий"} начнёт игру.`}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => void copyLink()} className={SMALL_BUTTON}>
                <Copy className="h-4 w-4" /> Скопировать ссылку
              </button>
              <button type="button" onClick={leave} className={SMALL_BUTTON}>
                Выйти
              </button>
            </div>
          </div>
          {help}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">В комнате: {players.length}</h2>
              {room.connected && (
                <span className="inline-flex items-center gap-1.5 text-sm text-success">
                  <Wifi className="h-4 w-4" /> на связи
                </span>
              )}
            </div>
            <ul className="grid gap-2 sm:grid-cols-2" data-testid="lobby-players">
              {players.map((p) => (
                <PlayerChip key={p.id} name={names[p.id] ?? p.name} you={p.id === myId} host={p.id === room.leader?.id} action={leading && p.id !== myId && <KickButton name={names[p.id] ?? p.name} onKick={() => room.kick(p.id)} />} />
              ))}
            </ul>
            {leading && <BannedList people={room.banned} onReturn={room.unkick} />}
          </div>
          {leading && (
            <div className="flex flex-col gap-5 border-t border-border-subtle pt-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <span className="text-base font-semibold">Секунд на слово</span>
                  <Segmented
                    label="Секунд на слово"
                    value={String(turnSec)}
                    onChange={(v) => setTurnSec(Number(v))}
                    options={PARTY_TURN_OPTIONS.map((n) => ({ value: String(n), label: n }))}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-base font-semibold">Жизней у каждого</span>
                  <Segmented
                    label="Жизней у каждого"
                    value={String(lives)}
                    onChange={(v) => setLives(Number(v))}
                    options={PARTY_LIVES_OPTIONS.map((n) => ({ value: String(n), label: n }))}
                  />
                </div>
              </div>
              <p className="text-base text-text-secondary">
                {lives === 1 ? "Кто не успел, сразу вылетает." : `Кто не успел, теряет жизнь. Всего ${livesLabel(lives)}.`}{" "}
                С каждым кругом времени на секунду меньше.
              </p>
              <CategoryPicker value={category} onChange={setCategory} />
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-base">
                <input
                  type="checkbox"
                  checked={spectating}
                  onChange={(e) => {
                    setSpectating(e.target.checked);
                    room.update({ spectator: e.target.checked });
                  }}
                  className="h-5 w-5 cursor-pointer accent-[var(--bl-accent)]"
                />
                <Eye className="h-5 w-5" /> Я веду урок и только смотрю
              </label>
              <button
                type="button"
                onClick={start}
                disabled={players.length < PARTY_MIN_PLAYERS}
                className="inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-lg font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-5 w-5" />
                {players.length < PARTY_MIN_PLAYERS ? "Нужно хотя бы двое" : `Начать игру (${players.length})`}
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (state.phase === "finished") {
    const places = partyPlaces(state);
    const winner = places[0];
    const longest = [...state.words].sort((a, b) => b.word.length - a.word.length)[0];
    const myPlace = places.findIndex((p) => p.id === myId) + 1;
    return (
      <div className="flex flex-col gap-4">
        {roomBar}
        {help}
        <section className="flex flex-col items-center gap-5 rounded-2xl border border-border-subtle bg-bg-card p-6 text-center">
          <h2 className="text-3xl font-extrabold">
            {winner?.id === myId ? "Победа! Ты последний герой" : `Побеждает ${winner?.name ?? "дружба"}`}
          </h2>
          {myPlace > 3 && <p className="text-lg text-text-secondary">Твоё место: {myPlace} из {places.length}</p>}
          <Podium
            steps={Math.min(3, places.length)}
            places={places.slice(0, 3).map((p) => ({ name: p.name, note: wordsLabel(p.words), me: p.id === myId }))}
          />
          <p className="text-lg text-text-secondary">
            В цепочке {wordsLabel(state.words.length)}.
            {longest && (
              <>
                {" "}
                Самое длинное: <strong className="text-text-primary">{cap(longest.word)}</strong> (
                {state.players.find((p) => p.id === longest.playerId)?.name})
              </>
            )}
          </p>
          {leading ? (
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={start}
                disabled={players.length < PARTY_MIN_PLAYERS}
                className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-accent px-6 text-lg font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw className="h-5 w-5" /> Сыграть ещё раз
              </button>
              <button
                type="button"
                onClick={room.toLobby}
                className="min-h-12 cursor-pointer rounded-xl border border-border-strong px-6 text-lg font-semibold hover:bg-surface-hover"
              >
                Настройки
              </button>
            </div>
          ) : (
            <p className="text-base text-text-secondary" role="status">
              Новую игру начнёт {room.leader?.name ?? "ведущий"}. Она откроется сама.
            </p>
          )}
        </section>
        <WordTrail words={state.words.map((w) => w.word)} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {roomBar}
      {help}
      <PartyBoard key={state.gameId} room={room} />
      <AwayNote
        names={
          room.connected
            ? state.players.filter((p) => p.outOrder === null && !peers.some((x) => x.id === p.id)).map((p) => p.name)
            : []
        }
      />
      {leading && (
        <KickPanel
          people={peers.filter((p) => p.id !== myId).map((p) => ({ id: p.id, name: names[p.id] ?? p.name }))}
          banned={room.banned}
          onKick={room.kick}
          onReturn={room.unkick}
        />
      )}
      <WordTrail words={state.words.map((w) => w.word)} />
    </div>
  );
}

const SMALL_BUTTON =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 text-base font-semibold text-text-primary hover:bg-surface-hover";

function Intro() {
  return (
    <header className="text-center">
      <h1 className="text-3xl font-extrabold">Цепочка всем классом</h1>
      <p className="mt-1.5 text-lg text-text-secondary">
        Ходим по кругу. Каждое слово начинается с последней буквы прошлого. Кто не успел, вылетает. Последний побеждает.
      </p>
    </header>
  );
}

function WordTrail({ words }: { words: string[] }) {
  if (words.length === 0) return null;
  return (
    <section aria-label="Названные слова" className="rounded-2xl border border-border-subtle bg-bg-card p-4">
      <h2 className="text-base font-bold">Уже назвали: {words.length}</h2>
      <p className="mt-1.5 max-h-40 overflow-y-auto text-lg leading-relaxed text-text-secondary">
        {[...words].reverse().map(cap).join(", ")}
      </p>
    </section>
  );
}

/** Экран хода: круг, буква, поле ввода. */
function PartyBoard({ room }: { room: ReturnType<typeof usePartyRoom> }) {
  const { state, myId } = room;
  const boardRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(-1);
  const [now, setNow] = useState(() => Date.now());

  const active = activeParty(state);
  const myTurn = active?.id === myId;
  useTypeAnywhere(boardRef, myTurn);
  const me = state.players.find((p) => p.id === myId) ?? null;
  const limit = turnLimitMs(state);
  const leftMs = Math.max(0, Math.min(limit, limit - (now - state.turnStartedAtMs)));
  const seconds = Math.ceil(leftMs / 1000);
  // Слово отправлено и ждёт ответа ведущего
  const waiting = sentAt === state.turnStartedAtMs;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(id);
  }, []);

  // Игра видна целиком, без прокрутки
  useEffect(() => {
    boardRef.current?.scrollIntoView({ block: "start" });
  }, []);

  // Мой ход: зовём звуком и ставим курсор
  useEffect(() => {
    if (!myTurn) return;
    soundSynth.playSuccess();
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      setDraft("");
      setProblem(null);
    };
  }, [myTurn, state.turnStartedAtMs]);

  useEffect(() => {
    if (myTurn && seconds <= 3 && seconds > 0) soundSynth.playTick();
  }, [myTurn, seconds]);

  const last = state.last;
  useEffect(() => {
    if (last?.kind === "word") soundSynth.playPop(4);
    else if (last) soundSynth.playError();
  }, [last]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!myTurn || waiting) return;
    const wrong = partyWordProblem(state, draft);
    setProblem(wrong);
    if (wrong) {
      soundSynth.playError();
      return;
    }
    setSentAt(state.turnStartedAtMs);
    room.submit(draft);
  };

  const nameOf = (id: string) => (id === myId ? "ты" : (state.players.find((p) => p.id === id)?.name ?? "Игрок"));
  const queue = upcoming(state, state.players.length);
  const myStep = queue.findIndex((p) => p.id === myId) + 1;
  const out = state.players.filter((p) => p.outOrder !== null);

  return (
    <section ref={boardRef} className="flex scroll-mt-40 flex-col sm:scroll-mt-18 items-center gap-3 rounded-2xl border border-border-subtle bg-bg-card p-4 sm:p-6">
      <div className="text-center" role="status">
        <p className="text-2xl font-extrabold" data-testid="party-turn">
          {myTurn ? "Твой ход!" : `Ходит ${active?.name}`}
        </p>
        <p className="mt-0.5 min-h-7 text-lg text-text-secondary">
          {last?.kind === "word" && (
            <>
              {cap(nameOf(last.playerId))}: <strong className="text-text-primary">{cap(last.word)}</strong>
              {last.skipped && ` («${last.skipped.toUpperCase()}» пропускаем)`}
            </>
          )}
          {last?.kind === "out" && (last.playerId === myId ? "Время вышло, ты вылетаешь" : `${nameOf(last.playerId)} вылетает: время вышло`)}
          {last?.kind === "miss" && (last.playerId === myId ? "Время вышло, минус жизнь" : `${nameOf(last.playerId)} теряет жизнь`)}
          {last?.kind === "left" && `${nameOf(last.playerId)} выходит из игры`}
          {last?.kind === "back" && `${last.playerId === myId ? "Ты" : nameOf(last.playerId)} снова в игре`}
          {!last && "Первое слово цепочки"}
        </p>
      </div>

      {me && me.outOrder === null ? (
        <form onSubmit={submit} className="flex w-full max-w-md flex-col gap-2">
          <div className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              aria-label="Твоё слово"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setProblem(null);
              }}
              readOnly={!myTurn || waiting}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={
                myTurn ? `Слово на «${state.letter}»` : myStep === 1 ? "Ты следующий" : `Ты через ${myStep}`
              }
              className={cn(
                "h-14 min-w-0 flex-1 rounded-xl border-2 bg-bg-elevated px-4 text-xl font-semibold placeholder:font-normal placeholder:text-text-faint focus:outline-none",
                problem ? "border-error" : myTurn ? "border-accent" : "border-border-subtle",
              )}
            />
            <button
              type="submit"
              disabled={!myTurn || waiting}
              className="h-14 cursor-pointer rounded-xl bg-accent px-5 text-lg font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              Ответить
            </button>
          </div>
          <p role="alert" className="min-h-6 text-center text-base font-semibold text-error">
            {problem}
          </p>
        </form>
      ) : (
        <p className="text-lg text-text-secondary">
          {me ? "Ты уже не ходишь. Смотри, кто победит!" : "Ты смотришь. В следующую игру войдут все, кто в комнате."}
        </p>
      )}

      <PartyRing state={state} myId={myId} left={leftMs / limit} seconds={seconds} />

      <p className="text-base text-text-secondary">
        В игре {alivePlayers(state).length} из {state.players.length}
        {queue[0] && `. Дальше ${nameOf(queue[0].id)}`}
        {out.length > 0 && `. Вылетели: ${out.map((p) => p.name).join(", ")}`}
      </p>
    </section>
  );
}
