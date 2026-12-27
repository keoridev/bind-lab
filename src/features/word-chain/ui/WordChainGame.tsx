import {
  type FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Info,
  Monitor,
  Play,
  RotateCcw,
  Send,
  SkipForward,
  Trophy,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  generateRoomCode,
  isValidRoomCode,
  BannedList,
  KickButton,
  KickPanel,
  normalizeRoomCode,
  Podium,
  ROOM_CODE_LENGTH,
} from "@/features/word-duel";
import {
  type Banned,
  createFreeRoomCode,
  findRoom,
  isSupabaseConfigured,
} from "@/shared/api";
import { useSessionStore } from "@/entities/session";
import { ConnectionHelp } from "@/shared/ui";
import {
  bigParty,
  cn,
  dedupePlayerNames,
  forgetSeat,
  isRealPlayerName,
  isReload,
  PLAYER_NAME_MAX,
  playerIdOfTab,
  readOpenGame,
  readSeat,
  cleanPlayerName,
  readSharedNick,
  soundSynth,
  useOpenGame,
  useTypeAnywhere,
  writeSeat,
  writeSharedNick,
} from "@/shared/lib";
import { Absence, goneLimit } from "../model/absence";
import {
  type ChainGameState,
  chainPlaces,
  createLobbyChainState,
  dropChainPlayers,
  ERROR_TIME_PENALTY_MS,
  expireChainTime,
  MAX_ATTEMPTS,
  pickRandomStartingLetter,
  returnChainPlayers,
  skipChainTurn,
  startChainMatch,
  submitChainWord,
  turnsUntil,
} from "../model/chainEngine";
import {
  type ChainPresencePeer,
  type ChainRoomConnection,
  joinChainRoom,
} from "../model/chainRealtime";
import {
  type ChainCategory,
  loadExtendedRussianDictionary,
  pickBotChainWord,
} from "../model/dictionary";
import {
  type ChainVersion,
  compareVersions,
  NO_VERSION,
  packChain,
  unpackChain,
} from "../model/chainSync";
import { readTimeChoice, saveTimeChoice } from "../model/chainTime";
import { plural, wordsLabel } from "../model/labels";
import { defaultLocalName, LOCAL_MAX_PLAYERS, readLocalNames, saveLocalNames } from "../model/localNames";
import { pickTeller, visitKey } from "../model/roomVisit";
import { LISTEN_MS } from "../model/usePartyRoom";
import { AwayNote } from "./AwayNote";
import { ChainPlayerCard, ChainPlayerList } from "./ChainPlayers";
import { ChainSettings } from "./ChainSettings";

/** Сколько ждём соперника, у которого вышло время, прежде чем закончить партию за него. */
const TIMEOUT_GRACE_MS = 4000;
/** За пропавшего решает один компьютер. Если и он молчит, через столько — следующий. */
const BACKUP_STEP_MS = 2500;
/** С такой компанией ждать своего хода уже долго. */
const CROWD = 10;

type ChainMode = "online" | "local" | "bot";

/** Что запоминаем о партии, чтобы F5 из неё не выкинул. */
interface KeptChain {
  myId: string;
  mode: ChainMode;
  state: ChainGameState;
  version: ChainVersion;
  draft: string;
  /** Сколько уже длится ход. */
  elapsedMs: number;
}

/** Партия за одним компьютером или с ботом: время без страницы не считаем. */
function keptSolo(myId: string): KeptChain | null {
  const kept = readOpenGame<KeptChain>("chain")?.data;
  if (!kept) return null;
  const mine = (id: string) => (id === kept.myId ? myId : id);
  const { state } = kept;
  return {
    ...kept,
    state: {
      ...state,
      players: state.players.map((p) => ({ ...p, id: mine(p.id) })),
      history: state.history.map((h) => ({ ...h, playerId: mine(h.playerId) })),
      winnerId: state.winnerId && mine(state.winnerId),
      loserId: state.loserId && mine(state.loserId),
      turnStartedAtMs: Date.now() - kept.elapsedMs,
    },
  };
}

/** Партия и её первая буква: по ним видно, что барабан крутить уже не нужно. */
const dropKeyOf = (g: ChainGameState) => `${g.players.map((p) => p.id).join("-")}-${g.currentLetter}`;

export function WordChainGame() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRoomParam =
    searchParams.get("game") === "chain"
      ? normalizeRoomCode(searchParams.get("room") ?? "")
      : "";

  // Обновили страницу посреди партии — возвращаемся тем же игроком
  const [returning] = useState(() => {
    const seat = readSeat("chain", initialRoomParam);
    return seat !== null && (seat.host || isReload());
  });
  const [playerId] = useState<string>(playerIdOfTab);
  const [kept] = useState(() => (initialRoomParam ? null : keptSolo(playerId)));
  const connRef = useRef<ChainRoomConnection | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const turnRef = useRef<HTMLDivElement>(null);
  /** Партия, в которой барабан с первой буквой уже остановился. */
  const [settledDrop, setSettledDrop] = useState<string | null>(kept && dropKeyOf(kept.state));

  const [mode, setMode] = useState<ChainMode>(
    kept?.mode ?? (initialRoomParam || isSupabaseConfigured ? "online" : "local"),
  );
  const [playerOneName, setPlayerOneName] = useState(
    () => cleanPlayerName(readSharedNick()),
  );
  /** Кто ещё играет за этим же компьютером. */
  const [localNames, setLocalNames] = useState(readLocalNames);
  const [category, setCategory] = useState<ChainCategory>("all");
  const [initialTimeSec, setInitialTimeSec] = useState<number>(readTimeChoice);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Фоновая подгрузка полного словаря 137 000+ русских слов («оливье» и др.)
  useEffect(() => {
    void loadExtendedRussianDictionary();
  }, []);

  // Онлайн-комната
  const [roomCode, setRoomCode] = useState(initialRoomParam);
  const [joinInput, setJoinInput] = useState(initialRoomParam);
  const [inRoom, setInRoom] = useState(false);
  const [connected, setConnected] = useState(false);
  const [connReason, setConnReason] = useState<string | undefined>();
  const [copiedLink, setCopiedLink] = useState(false);
  const [peers, setPeers] = useState<ChainPresencePeer[]>([]);
  const [nameError, setNameError] = useState(false);
  // Проверка кода: пока идёт, кнопка «Войти» занята; если комнаты нет — пишем причину под полем
  const [checking, setChecking] = useState(false);
  const [joinError, setJoinError] = useState("");
  const peerNames = useMemo(() => dedupePlayerNames(peers), [peers]);
  // Входим сразу только по ссылке, с которой открыли игру, и если имя уже сохранено (иначе
  // ребёнок сначала пишет имя). Код, который появился в адресе после «Создать» или «Войти»,
  // не ссылка: повторное подключение к своей же комнате обрывало связь.
  const [linkRoom] = useState(() => (readSharedNick() !== "" ? initialRoomParam : ""));

  // Состояние матча
  const [game, setGame] = useState<ChainGameState>(() => kept?.state ?? createLobbyChainState());
  const [draft, setDraft] = useState(kept?.draft ?? "");
  const gameRef = useRef(game);
  const versionRef = useRef<ChainVersion>(kept?.version ?? NO_VERSION);
  /** После F5 сначала слушаем комнату и до этого времени за других не решаем. */
  const listenUntilRef = useRef(0);
  useOpenGame(() => {
    if (mode === "online" ? !inRoom || versionRef.current.rev === 0 : game.phase === "lobby") return null;
    const data: KeptChain = {
      myId: playerId,
      mode,
      state: gameRef.current,
      version: versionRef.current,
      draft,
      elapsedMs: Date.now() - gameRef.current.turnStartedAtMs,
    };
    return { place: mode === "online" ? `chain:${roomCode}` : "chain", data };
  });
  const peersRef = useRef<ChainPresencePeer[]>([]);
  const [absence] = useState(() => new Absence());
  const [banned, setBanned] = useState<Banned[]>([]);
  const welcomeTimerRef = useRef<number | undefined>(undefined);
  const showState = useCallback((next: ChainGameState, version: ChainVersion) => {
    gameRef.current = next;
    versionRef.current = version;
    setGame(next);
  }, []);

  const handleNameOneChange = (val: string) => {
    const clean = val.slice(0, 18);
    setPlayerOneName(clean);
    setNameError(false);
    writeSharedNick(cleanPlayerName(clean));
    connRef.current?.updatePresenceName(cleanPlayerName(clean) || "Игрок 1");
  };

  const changeLocalNames = (names: string[]) => {
    setLocalNames(names);
    saveLocalNames(names);
  };

  const sendCurrent = useCallback(() => {
    connRef.current?.broadcastState(packChain(gameRef.current, versionRef.current));
  }, []);

  const leaveOnlineRoom = useCallback(() => {
    connRef.current?.leave();
    connRef.current = null;
    setInRoom(false);
    setConnected(false);
    setRoomCode("");
    setPeers([]);
    showState(createLobbyChainState(), NO_VERSION);
    setSearchParams({ game: "chain" });
  }, [setSearchParams, showState]);

  /** Проверяет имя, код и связь. Возвращает чистый код или null (с подсказкой ребёнку). */
  const validateJoin = useCallback(
    (rawCode: string): string | null => {
      if (!isRealPlayerName(playerOneName)) {
        setNameError(true);
        toast.error("Сначала напиши своё имя");
        document.getElementById("chain-p1")?.focus();
        return null;
      }
      const code = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(code)) {
        setJoinError(`Код — ${ROOM_CODE_LENGTH} цифры, например 4821`);
        return null;
      }
      if (!isSupabaseConfigured) {
        toast.error(
          "Онлайн-комнаты недоступны без Supabase — выбери режим на 1 ПК или с ботом",
        );
        return null;
      }
      return code;
    },
    [playerOneName],
  );

  const openRoom = useCallback(
    (code: string, created = false) => {
      connRef.current?.leave();
      const seat = readSeat("chain", code);
      const joinedAt = seat?.joinedAt ?? Date.now();
      setRoomCode(code);
      setInRoom(true);
      writeSeat({ game: "chain", room: code, id: playerId, joinedAt, host: created || Boolean(seat?.host), spectator: false });
      setBanned([]);
      const before = readOpenGame<KeptChain>(`chain:${code}`)?.data;
      const mine = before?.myId === playerId ? before : null;
      listenUntilRef.current = mine ? Infinity : 0;
      showState(mine?.state ?? createLobbyChainState(), mine?.version ?? NO_VERSION);
      if (mine) {
        setDraft(mine.draft);
        setSettledDrop(dropKeyOf(mine.state));
      }
      setSearchParams({ game: "chain", room: code });

      const selfPeer: ChainPresencePeer = {
        id: playerId,
        name: playerOneName.trim() || "Игрок 1",
        joinedAt,
        visit: Date.now(),
      };
      setPeers([selfPeer]);
      peersRef.current = [selfPeer];
      absence.clear();

      const conn = joinChainRoom(code, selfPeer, {
        onStatus: (ok, reason) => {
          setConnected(ok);
          if (ok && listenUntilRef.current === Infinity) listenUntilRef.current = Date.now() + LISTEN_MS;
          setConnReason(ok ? undefined : reason);
        },
        onPresence: (found) => {
          const list = found.length > 0 ? found : [selfPeer];
          const before = new Set(peersRef.current.map(visitKey));
          peersRef.current = list;
          setPeers(list);
          absence.update(gameRef.current.players, list);
          // Кто-то вошёл посреди партии: один из нас досылает ему текущую игру
          if (pickTeller(before, list)?.id === playerId && versionRef.current.rev > 0) {
            window.clearTimeout(welcomeTimerRef.current);
            welcomeTimerRef.current = window.setTimeout(sendCurrent, 400);
          }
        },
        onKicked: () => {
          leaveOnlineRoom();
          toast.info("Ведущий убрал тебя из комнаты. Войти снова можно, когда он тебя вернёт");
        },
        onBans: setBanned,
        onStateSync: (wire) => {
          const remote = unpackChain(wire);
          const order = compareVersions(remote.version, versionRef.current);
          // У кого-то старое состояние: верное ему показывает один из нас
          if (order < 0 && peersRef.current.find((p) => p.id !== remote.version.by)?.id === playerId) {
            sendCurrent();
          }
          if (order <= 0) return;
          // Кто-то выбыл, а ход тот же: набранное слово не стираем
          if (remote.state.history.length !== gameRef.current.history.length || remote.state.phase !== "playing") setDraft("");
          showState(remote.state, remote.version);
          absence.update(remote.state.players, peersRef.current);
        },
      });
      connRef.current = conn;
    },
    [playerId, playerOneName, absence, leaveOnlineRoom, sendCurrent, setSearchParams, showState],
  );

  /**
   * Вход по коду друга: сначала проверяем, что комната есть.
   * Если код от «Гонки печати» — открываем её; если такой комнаты нет — говорим об этом.
   */
  const connectOnlineRoom = useCallback(
    async (rawCode: string) => {
      const code = validateJoin(rawCode);
      if (!code) return;
      setJoinError("");
      setChecking(true);
      const lookup = await findRoom(code);
      setChecking(false);
      if (lookup.checked && lookup.kind === null) {
        forgetSeat(code);
        setJoinError(`Комнаты ${code} нет. Проверь цифры или создай свою.`);
        return;
      }
      if (lookup.kind !== null && lookup.kind !== "chain") {
        toast.info("Это комната другой игры — открываю её");
        setSearchParams({ game: lookup.kind, room: code });
        return;
      }
      openRoom(code);
    },
    [validateJoin, openRoom, setSearchParams],
  );

  const createOnlineRoom = useCallback(async () => {
    if (!validateJoin(generateRoomCode())) return;
    setJoinError("");
    setChecking(true);
    const code = await createFreeRoomCode(generateRoomCode);
    setChecking(false);
    openRoom(code, true);
  }, [validateJoin, openRoom]);

  // Автоподключение по ссылке /games?game=chain&room=XXXXX
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (
      autoJoinedRef.current ||
      !linkRoom ||
      !isSupabaseConfigured
    ) {
      return;
    }
    autoJoinedRef.current = true;
    const id = window.setTimeout(
      // Своя комната после F5 может оказаться пустой, поэтому её не ищем
      () => (returning ? openRoom(linkRoom) : void connectOnlineRoom(linkRoom)),
      0,
    );
    return () => window.clearTimeout(id);
  }, [linkRoom, returning, openRoom, connectOnlineRoom]);

  useEffect(() => {
    return () => {
      window.clearTimeout(welcomeTimerRef.current);
      connRef.current?.leave();
      connRef.current = null;
    };
  }, []);

  // Пока барабан крутится, первую букву нигде не показываем
  const dropKey = dropKeyOf(game);
  const letterShown = game.history.length > 0 || settledDrop === dropKey;

  // Партия началась: показываем, чей ход (на телефоне экран остаётся прокрученным к кнопке)
  useEffect(() => {
    if (game.phase === "playing") {
      turnRef.current?.scrollIntoView({ block: "center" });
    }
  }, [game.phase]);

  // Партия кончилась на глазах: засчитываем в наклейки. Вдвоём за одним ПК непонятно, чья победа
  const recordGame = useSessionStore((s) => s.recordGame);
  const wasPlayingRef = useRef(false);
  // Выбыл из-за обрыва связи и вернулся
  const myOut = game.phase === "playing" ? game.players.find((p) => p.id === playerId)?.out : undefined;
  const wasOutRef = useRef(myOut);
  useEffect(() => {
    if (wasOutRef.current === "left" && myOut === null) recordGame({ comebacks: 1 });
    wasOutRef.current = myOut;
  }, [myOut, recordGame]);
  useEffect(() => {
    if (game.phase === "finished" && wasPlayingRef.current && mode !== "local") {
      const me = game.players.find((p) => p.id === playerId);
      if (me) recordGame({ chainWords: me.wordsCount, chainWins: game.winnerId === playerId ? 1 : 0 });
      if (me && game.winnerId === playerId) bigParty();
    }
    wasPlayingRef.current = game.phase === "playing";
  }, [game, mode, playerId, recordGame]);

  // Фокус в поле ввода при смене хода
  useEffect(() => {
    if (game.phase !== "playing") return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(id);
  }, [game.phase, game.activePlayerIndex]);

  const applyAndSyncState = useCallback(
    (nextState: ChainGameState, forced = false) => {
      const version = { rev: versionRef.current.rev + 1, by: playerId, forced };
      showState(nextState, version);
      if (mode === "online") {
        connRef.current?.broadcastState(packChain(nextState, version));
      }
    },
    [mode, playerId, showState],
  );

  // Ход бота в режиме «Против бота»
  useEffect(() => {
    if (game.phase !== "playing" || mode !== "bot") return;
    const active = game.players[game.activePlayerIndex];
    if (!active.isBot) return;

    const timerId = window.setTimeout(() => {
      const botWord = pickBotChainWord(
        game.currentLetter,
        game.category,
        game.usedWords,
      );
      if (botWord) {
        soundSynth.playKeyClick();
        applyAndSyncState(submitChainWord(game, botWord));
      } else {
        applyAndSyncState(skipChainTurn(game));
      }
    }, 850);

    return () => window.clearTimeout(timerId);
  }, [game, mode, applyAndSyncState]);

  // Шахматные часы: тикают каждые 100 мс только у активного игрока
  useEffect(() => {
    if (game.phase !== "playing") return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);

      const cur = gameRef.current;
      if (cur.phase !== "playing" || cur.turnStartedAtMs <= 0 || now < listenUntilRef.current) return;
      const active = cur.players[cur.activePlayerIndex];
      const remaining = active.timeLeftMs - (now - cur.turnStartedAtMs);

      // Ушедший выбывает, даже если ходит не он. Решает один, остальные страхуют по очереди
      const inGame = peersRef.current.filter((p) => cur.players.some((x) => x.id === p.id));
      const order = inGame.findIndex((p) => p.id === playerId);
      if (mode === "online" && connected && order >= 0) {
        const back = returnChainPlayers(cur, absence.backFor(order * BACKUP_STEP_MS, now));
        if (back !== cur) {
          applyAndSyncState(back);
          return;
        }
        const alive = cur.players.filter((p) => p.out === null).length;
        const gone = absence.goneFor(goneLimit(alive) + order * BACKUP_STEP_MS, now);
        if (cur.players.some((p) => p.out === null && gone.has(p.id))) {
          applyAndSyncState(dropChainPlayers(cur, gone, now), true);
          return;
        }
      }

      if (mode !== "online" || active.id === playerId) {
        if (remaining <= 0) {
          soundSynth.playError();
          applyAndSyncState(expireChainTime(cur));
        }
        return;
      }

      // У того, кто ходит, время вышло, а его компьютер молчит
      // Кто только смотрит, на партию не влияет
      const rank = inGame.filter((p) => p.id !== active.id).findIndex((p) => p.id === playerId);
      if (rank < 0 || !connected) return;
      if (remaining <= -TIMEOUT_GRACE_MS - rank * BACKUP_STEP_MS) applyAndSyncState(expireChainTime(cur), true);
    }, 100);
    return () => window.clearInterval(id);
  }, [game.phase, mode, connected, playerId, absence, applyAndSyncState]);

  /** Кто сыграет, если начать сейчас. */
  const lineUp = (): { id: string; name: string; isBot?: boolean }[] => {
    if (mode === "online") return peers.map((p) => ({ id: p.id, name: peerNames[p.id] ?? p.name }));
    const me = playerOneName.trim();
    if (mode === "bot") {
      return [
        { id: playerId, name: me || "Игрок" },
        { id: "chain-bot", name: "Бот-словесник", isBot: true },
      ];
    }
    const all = [me || "Игрок 1", ...localNames.map((n, i) => n.trim() || defaultLocalName(i))].map(
      (name, i) => ({ id: `local-${i + 1}`, name, joinedAt: i }),
    );
    const unique = dedupePlayerNames(all);
    return all.map(({ id }) => ({ id, name: unique[id] }));
  };

  const handleStartMatch = () => {
    if (mode === "online" && !isStarter) {
      toast.info(`Игру начинает ${peers[0].name}`);
      return;
    }
    const players = lineUp();
    if (players.length < 2) {
      toast.error("Дождись, пока кто-нибудь войдёт по коду комнаты");
      return;
    }
    const nowMs = Date.now();
    setNowTick(nowMs);
    setDraft("");
    absence.clear();
    applyAndSyncState(
      startChainMatch({
        players,
        // Буква выпадает сама, первый ход — по жребию: детям не нужно ничего настраивать
        startingLetter: pickRandomStartingLetter(category),
        startingPlayerIndex: Math.floor(Math.random() * players.length),
        category,
        initialTimeMs: initialTimeSec * 1000,
        nowMs,
      }),
    );
  };

  const activePlayer = game.players[game.activePlayerIndex];
  const canControlCurrentTurn =
    game.phase === "playing" &&
    (mode === "local" ||
      (mode === "bot" && !activePlayer.isBot) ||
      (mode === "online" && activePlayer.id === playerId));

  const myTurn =
    game.phase === "playing" && (mode === "local" || canControlCurrentTurn);

  const rootRef = useRef<HTMLDivElement>(null);
  useTypeAnywhere(rootRef, canControlCurrentTurn);

  const handleSubmitWord = (e: FormEvent) => {
    e.preventDefault();
    if (!canControlCurrentTurn) return;

    const prevHistoryLen = game.history.length;
    const next = submitChainWord(game, draft);

    if (next.history.length > prevHistoryLen) {
      soundSynth.playSuccess();
      setDraft("");
    } else if (
      next.lastFeedback?.kind === "error" ||
      next.lastFeedback?.kind === "skip"
    ) {
      soundSynth.playError();
      if (
        next.activePlayerIndex !== game.activePlayerIndex ||
        next.phase === "finished"
      ) {
        setDraft("");
      } else if (/[a-z]/i.test(draft)) setDraft("");
    }

    applyAndSyncState(next);
  };

  const handleSkipTurn = () => {
    if (!canControlCurrentTurn) return;
    soundSynth.playError();
    const next = skipChainTurn(game);
    setDraft("");
    applyAndSyncState(next);
  };

  const awayNames =
    mode === "online" && connected && game.phase === "playing"
      ? game.players.filter((p) => p.out === null && !peers.some((x) => x.id === p.id)).map((p) => p.name)
      : [];

  const kick = (id: string) => {
    connRef.current?.kick(id);
    if (game.phase === "playing") applyAndSyncState(dropChainPlayers(gameRef.current, new Set([id])));
  };

  const handleReturnToLobby = () => {
    const lobby = createLobbyChainState();
    setDraft("");
    applyAndSyncState(lobby);
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/games?game=chain&room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Ссылка на «Цепочку слов» скопирована");
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.info(`Код комнаты: ${roomCode}`);
    }
  };

  /** Партию настраивает и начинает первый в комнате. */
  const isStarter = peers.length < 2 || peers[0].id === playerId;
  /** Заканчивает и настраивает партию один, иначе любой ученик остановил бы игру всем. */
  const inCharge = mode !== "online" || isStarter;
  /** Больше двух игроков: вместо двух больших карточек — список. */
  const company = game.players.length > 2;
  const myTurns = turnsUntil(game, playerId);
  const playing = game.players.some((p) => p.id === playerId);
  const waitText =
    mode === "bot"
      ? "Подожди, скоро твоя очередь"
      : !playing
        ? "Ты войдёшь в следующую игру"
        : myTurns === null
          ? "Ты уже не ходишь. Смотри, кто победит"
          : myTurns === 1
            ? "Следующий ход твой"
            : `Твой ход через ${plural(myTurns, "ход", "хода", "ходов")}`;
  /** Сколько человек сыграет, если начать сейчас. */
  const crowd = mode === "online" ? peers.length : mode === "local" ? localNames.length + 1 : 2;
  const settings = (
    <ChainSettings
      timeSec={initialTimeSec}
      onTime={(sec) => {
        setInitialTimeSec(sec);
        saveTimeChoice(sec);
      }}
      category={category}
      onCategory={setCategory}
      players={crowd}
    />
  );

  const winnerPlayer = game.players.find((p) => p.id === game.winnerId) ?? null;
  const places = chainPlaces(game);

  return (
    <div ref={rootRef} className="flex flex-col gap-4">
      {/* Плашка комнаты во время игры */}
      {mode === "online" && inRoom && game.phase !== "lobby" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5">
          <div className="flex items-center gap-2 text-base">
            {connected ? (
              <Wifi className="h-4 w-4 text-success" />
            ) : (
              <WifiOff className="h-4 w-4 text-warning" />
            )}
            <span className="text-text-secondary">Онлайн-комната:</span>
            <strong className="tabular-nums text-base text-text-primary">
              {roomCode}
            </strong>
            <span className="text-text-muted">в сети {peers.length}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated min-h-10 px-3 text-base font-medium text-text-primary hover:bg-surface-hover"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-success" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              {copiedLink ? "Скопировано" : "Пригласить друзей"}
            </button>
            <button
              type="button"
              onClick={leaveOnlineRoom}
              className="cursor-pointer rounded-lg border border-border-subtle bg-bg-elevated min-h-10 px-3 text-base text-text-secondary hover:border-border-strong hover:text-text-primary"
            >
              Выйти
            </button>
          </div>
        </div>
      )}

      {mode === "online" && inRoom && !connected && (
        <ConnectionHelp
          reason={connReason}
          onRetry={() => openRoom(roomCode)}
        />
      )}

      {/* ===== ЭКРАН 1: НАСТРОЙКА ПЕРЕД ИГРОЙ (ЛОББИ) ===== */}
      {game.phase === "lobby" && (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
          <header className="text-center">
            <h1 className="text-3xl font-bold text-text-primary">
              Цепочка слов
            </h1>
            <p className="mt-1.5 text-base text-text-secondary">
              Каждое слово начинается с последней буквы прошлого. Побеждает
              тот, кто написал больше слов.
            </p>
            <ul className="mx-auto mt-3 flex max-w-lg list-disc flex-col gap-1 pl-5 text-left text-base text-text-secondary">
              <li>Пока ты думаешь, идёт твоё время. Кончилось, и ты выбываешь.</li>
              <li>
                За ошибку минус {Math.round(ERROR_TIME_PENALTY_MS / 1000)} секунды и одна попытка. Всего
                попыток {MAX_ATTEMPTS}.
              </li>
              <li>На Ь, Ъ, Ы, Й слов нет: берём букву перед ней, «соль» даёт «Л». В странах и городах так же с Я.</li>
            </ul>
          </header>

          {!inRoom && (
            <div
              role="radiogroup"
              aria-label="Как играем"
              className="grid grid-cols-1 gap-1.5 rounded-xl border border-border-subtle bg-bg-elevated p-1 sm:grid-cols-3"
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === "local"}
                onClick={() => {
                  if (inRoom) leaveOnlineRoom();
                  setMode("local");
                }}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-base font-semibold transition-colors",
                  mode === "local"
                    ? "bg-bg-card text-text-primary shadow-card"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                <Monitor className="h-4 w-4 shrink-0" />
                <span>На одном ПК</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === "online"}
                onClick={() => setMode("online")}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-base font-semibold transition-colors",
                  mode === "online"
                    ? "bg-bg-card text-text-primary shadow-card"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>С друзьями по коду</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={mode === "bot"}
                onClick={() => {
                  if (inRoom) leaveOnlineRoom();
                  setMode("bot");
                }}
                className={cn(
                  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-base font-semibold transition-colors",
                  mode === "bot"
                    ? "bg-bg-card text-text-primary shadow-card"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                <Bot className="h-4 w-4 shrink-0" />
                <span>Против бота</span>
              </button>
            </div>
          )}

          {mode === "online" && inRoom ? (
            <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-card">
              <div className="flex flex-col items-center gap-2 text-center">
                <span className="text-base font-semibold text-text-muted">
                  Код комнаты
                </span>
                <div className="tabular-nums text-5xl font-bold tracking-[0.2em] text-text-primary sm:text-6xl">
                  {roomCode}
                </div>
                <p className="max-w-md text-base text-text-secondary">
                  Назови эти 4 цифры друзьям или отправь ссылку. Играть можно
                  вдвоём, компанией и целым классом.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated min-h-10 px-3 text-base font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    {copiedLink ? (
                      <Check className="h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <Copy className="h-4 w-4 shrink-0" />
                    )}
                    <span>
                      {copiedLink ? "Ссылка скопирована" : "Скопировать ссылку"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={leaveOnlineRoom}
                    className="cursor-pointer rounded-lg border border-border-subtle min-h-10 px-3 text-base font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                  >
                    Выйти из комнаты
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-base font-semibold text-text-secondary">
                  <span>В комнате: {peers.length}</span>
                  {connected && (
                    <span className="inline-flex items-center gap-1 text-success">
                      <Wifi className="h-4 w-4 shrink-0" /> на связи
                    </span>
                  )}
                </div>

                <ul className="grid gap-2 sm:grid-cols-2">
                  {peers.map((p, idx) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated px-3.5 py-2.5 text-base"
                    >
                      <span className="truncate font-medium text-text-primary">
                        {idx + 1}. {peerNames[p.id] ?? p.name}
                        {p.id === playerId && (
                          <span className="ml-1.5 text-base text-text-muted">
                            (ты)
                          </span>
                        )}
                      </span>
                      {isStarter && p.id !== playerId ? (
                        <KickButton name={peerNames[p.id] ?? p.name} onKick={() => kick(p.id)} />
                      ) : (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-success" />
                      )}
                    </li>
                  ))}
                </ul>
                {isStarter && <BannedList people={banned} onReturn={(id) => connRef.current?.unkick(id)} />}
              </div>

              {/* Настраивает тот, кто начинает игру */}
              {isStarter && (
                <div className="flex flex-col gap-5 border-t border-border-subtle pt-4">
                  {settings}
                  {peers.length >= CROWD && (
                    <p className="text-base text-text-secondary">
                      Вас много, и своего хода придётся подождать. В «Цепочке классом» быстрее: там на слово
                      дают 10–30 секунд, а кто не успел, вылетает.
                    </p>
                  )}
                </div>
              )}

              {!isStarter ? (
                <div
                  role="status"
                  className="rounded-xl border border-border-subtle bg-bg-elevated px-4 py-3 text-center text-base text-text-secondary"
                >
                  Ждём, пока {peers[0].name} начнёт игру…
                </div>
              ) : (
                <button
                  type="button"
                  disabled={peers.length < 2}
                  onClick={handleStartMatch}
                  className={cn(
                    "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-bold transition-colors",
                    peers.length >= 2
                      ? "cursor-pointer bg-accent text-white hover:bg-accent-hover"
                      : "cursor-not-allowed border border-border-subtle bg-bg-elevated text-text-muted",
                  )}
                >
                  <Play className="h-5 w-5 shrink-0" />
                  <span>
                    {peers.length < 2
                      ? "Ждём второго игрока…"
                      : peers.length === 2
                        ? "Начать игру"
                        : `Начать игру (${peers.length})`}
                  </span>
                </button>
              )}
            </section>
          ) : (
            <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-card">
              {/* Имена игроков */}
              <div
                className={cn(
                  "grid gap-3",
                  mode === "local"
                    ? "grid-cols-1 sm:grid-cols-2"
                    : "grid-cols-1",
                )}
              >
                <div className="min-w-0">
                  <label
                    htmlFor="chain-p1"
                    className="mb-1.5 block text-base font-semibold text-text-secondary"
                  >
                    {mode === "local" ? "Имя 1-го игрока" : "Твоё имя"}
                  </label>
                  <input
                    id="chain-p1"
                    type="text"
                    value={playerOneName}
                    onChange={(e) => handleNameOneChange(e.target.value)}
                    aria-invalid={nameError}
                    placeholder={
                      mode === "online"
                        ? "Напиши, как тебя зовут"
                        : "Например, Сова"
                    }
                    className={cn(
                      "h-12 w-full min-w-0 rounded-xl border bg-bg-elevated px-3.5 text-base text-text-primary focus:outline-none",
                      nameError
                        ? "border-error focus:border-error"
                        : "border-border-subtle focus:border-accent",
                    )}
                  />
                  {nameError && (
                    <p className="mt-1 text-base text-error">
                      Без имени другие не поймут, кто ты.
                    </p>
                  )}
                </div>

                {mode === "local" &&
                  localNames.map((name, i) => (
                    <div key={i} className="min-w-0">
                      <label
                        htmlFor={`chain-p${i + 2}`}
                        className="mb-1.5 block text-base font-semibold text-text-secondary"
                      >
                        Имя {i + 2}-го игрока
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`chain-p${i + 2}`}
                          type="text"
                          value={name}
                          maxLength={PLAYER_NAME_MAX}
                          onChange={(e) =>
                            changeLocalNames(localNames.map((n, k) => (k === i ? e.target.value : n)))
                          }
                          placeholder="Например, Лиса"
                          className="h-12 w-full min-w-0 rounded-xl border border-border-subtle bg-bg-elevated px-3.5 text-base text-text-primary focus:border-accent focus:outline-none"
                        />
                        {localNames.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Убрать игрока ${name || i + 2}`}
                            onClick={() => changeLocalNames(localNames.filter((_, k) => k !== i))}
                            className="inline-flex h-12 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                          >
                            <X className="h-5 w-5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                {mode === "local" && localNames.length + 1 < LOCAL_MAX_PLAYERS && (
                  <button
                    type="button"
                    onClick={() => changeLocalNames([...localNames, defaultLocalName(localNames.length)])}
                    className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 self-end rounded-xl border border-dashed border-border-strong px-4 text-base font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    <UserPlus className="h-5 w-5" /> Добавить игрока
                  </button>
                )}
              </div>

              {/* В онлайне время и слова выбирают уже в комнате */}
              {mode !== "online" && settings}

              {/* Действие: вход/создание комнаты или сразу старт */}
              {mode === "online" ? (
                <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
                  <div className="flex flex-col gap-2">
                    <span className="text-base font-semibold text-text-secondary">
                      Введи 4 цифры от друга
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label="Код комнаты"
                        value={joinInput}
                        onChange={(e) => {
                          setJoinInput(normalizeRoomCode(e.target.value));
                          setJoinError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            void connectOnlineRoom(joinInput);
                        }}
                        placeholder="0000"
                        className="h-12 min-w-0 flex-1 rounded-xl border-2 border-border-subtle bg-bg-elevated px-3 text-center tabular-nums text-2xl font-bold tracking-[0.35em] text-text-primary placeholder:text-text-faint focus:border-accent focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void connectOnlineRoom(joinInput)}
                        disabled={
                          joinInput.length < ROOM_CODE_LENGTH || checking
                        }
                        className="h-12 shrink-0 cursor-pointer rounded-xl bg-accent px-5 text-base font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {checking ? "Ищу…" : "Войти"}
                      </button>
                    </div>
                    {joinError && (
                      <p
                        role="alert"
                        className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-base font-semibold text-error"
                      >
                        {joinError}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-base text-text-faint">
                    <span className="h-px flex-1 bg-border-subtle" />
                    <span>или</span>
                    <span className="h-px flex-1 bg-border-subtle" />
                  </div>

                  <button
                    type="button"
                    onClick={() => void createOnlineRoom()}
                    disabled={checking}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-bg-elevated px-4 text-base font-semibold text-text-primary transition-colors hover:bg-surface-hover"
                  >
                    <Users className="h-4 w-4 shrink-0" />
                    <span>Создать комнату для игры</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-bold text-white transition-colors hover:bg-accent-hover"
                >
                  <Play className="h-5 w-5 shrink-0" />
                  <span>Начать игру</span>
                </button>
              )}
            </section>
          )}

        </div>
      )}

      {/* ===== ЭКРАН 2 и 3: ИГРА И ИТОГИ ===== */}
      {game.phase !== "lobby" && (
        <div className="flex flex-col gap-4">
          {/* Крупная плашка: чей ход и кто начинал */}
          {game.phase === "playing" && (
            <div
              ref={turnRef}
              role="status"
              aria-live="polite"
              className={cn(
                "flex flex-col items-center gap-1 rounded-2xl border-2 px-4 py-4 text-center",
                myTurn
                  ? "border-accent bg-accent text-white"
                  : "border-border-strong bg-bg-elevated text-text-primary",
              )}
            >
              <span className="text-2xl font-extrabold sm:text-3xl">
                {mode === "local"
                  ? `Ходит ${activePlayer.name}`
                  : myTurn
                    ? "Твой ход!"
                    : `Ходит ${activePlayer.name}`}
              </span>
              <span
                className={cn(
                  "text-base",
                  myTurn ? "text-white" : "text-text-secondary",
                )}
              >
                {mode !== "local" && !myTurn ? waitText : "Назови слово на букву ниже"}
              </span>
              {game.history.length === 0 && (
                <span
                  className={cn(
                    "mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-base font-semibold",
                    myTurn ? "bg-black/20" : "bg-accent/15 text-accent-soft",
                  )}
                >
                  <Dices className="h-4 w-4 shrink-0" />
                  <span>Первым ходит {activePlayer.name} — так выпал жребий</span>
                </span>
              )}
            </div>
          )}

          {/* Вдвоём видно обоих, в компании — того, кто ходит (остальные списком ниже) */}
          {(!company || game.phase === "playing") && (
            <div className={cn("grid grid-cols-1 gap-3", !company && "sm:grid-cols-2")}>
              {(company ? [activePlayer] : game.players).map((p) => (
                <ChainPlayerCard
                  key={p.id}
                  game={game}
                  player={p}
                  now={nowTick}
                  me={mode === "online" && p.id === playerId}
                />
              ))}
            </div>
          )}

          {/* Центральная арена ввода слова */}
          {game.phase === "playing" && (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-border-subtle bg-bg-card p-5 sm:p-6">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div className="text-base font-semibold text-text-secondary">
                  Слово на букву
                </div>
                {game.history.length === 0 ? (
                  <LetterDrop
                    key={dropKey}
                    letter={game.currentLetter}
                    settled={settledDrop === dropKey}
                    onSettled={() => setSettledDrop(dropKey)}
                  />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-3xl border-4 border-accent bg-accent/10 tabular-nums text-6xl font-extrabold text-text-primary">
                    {game.currentLetter}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSubmitWord}
                className="flex w-full max-w-[560px] flex-col gap-3"
              >
                <input
                  ref={inputRef}
                  type="text"
                  disabled={!canControlCurrentTurn}
                  spellCheck={false}
                  autoComplete="off"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    !letterShown
                      ? "Буква выпадает…"
                      : canControlCurrentTurn
                      ? `Слово на «${game.currentLetter}»…`
                      : `Ждём ход игрока ${activePlayer.name}…`
                  }
                  className="h-14 w-full shrink-0 rounded-xl border-2 border-border-strong bg-bg-elevated px-4 tabular-nums text-xl font-semibold text-text-primary focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />

                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={!canControlCurrentTurn}
                    className="inline-flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 "
                  >
                    <Send className="h-5 w-5" />
                    Ответить
                  </button>

                  <button
                    type="button"
                    disabled={!canControlCurrentTurn}
                    onClick={handleSkipTurn}
                    title="Пропустить слово и потерять 1 сердечко"
                    className="inline-flex h-14 cursor-pointer items-center justify-center gap-1.5 rounded-xl border whitespace-nowrap border-border-subtle bg-bg-elevated px-3 sm:px-4 text-base font-semibold text-text-secondary transition-colors hover:border-error/60 hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <SkipForward className="h-4 w-4" />
                    Пропустить (осталось {activePlayer.hearts})
                  </button>
                </div>
              </form>

              {/* Живая подсказка / причина ошибки */}
              {letterShown && game.lastFeedback && (
                <div
                  className={cn(
                    "flex w-full max-w-[560px] items-start gap-2 rounded-lg border px-3.5 py-2.5 text-base leading-snug",
                    game.lastFeedback.kind === "ok" &&
                      "border-success/40 bg-success/[0.08] text-text-primary",
                    game.lastFeedback.kind === "error" &&
                      "border-error/40 bg-error/[0.08] text-text-primary",
                    game.lastFeedback.kind === "skip" &&
                      "border-warning/40 bg-warning/[0.08] text-text-primary",
                    game.lastFeedback.kind === "info" &&
                      "border-border-subtle bg-bg-elevated text-text-secondary",
                  )}
                >
                  {game.lastFeedback.kind === "ok" && (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                  )}
                  {game.lastFeedback.kind === "error" && (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error" />
                  )}
                  {(game.lastFeedback.kind === "skip" ||
                    game.lastFeedback.kind === "info") && (
                    <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent-soft" />
                  )}
                  <span>{game.lastFeedback.text}</span>
                </div>
              )}
            </div>
          )}

          {/* Экран завершения партии: победа или поражение + счёт по словам */}
          {game.phase === "finished" && (() => {
            const iPlay = mode !== "local" && game.players.some((p) => p.id === playerId);
            const didViewerWin = iPlay && game.winnerId === playerId;
            const didViewerLose = iPlay && !didViewerWin;
            const headline = didViewerWin
              ? "Победа!"
              : `Побеждает ${winnerPlayer?.name ?? "соперник"}`;

            return (
              <div
                className={cn(
                  "flex flex-col items-center gap-3 rounded-xl border p-6 text-center",
                  didViewerLose
                    ? "border-error/45 bg-error/[0.07]"
                    : "border-success/45 bg-success/[0.07]",
                )}
              >
                {didViewerLose ? (
                  <AlertCircle className="h-9 w-9 text-error" />
                ) : (
                  <Trophy className="h-9 w-9 text-warning" />
                )}

                <h2 className="text-2xl font-extrabold text-text-primary">
                  {headline}
                </h2>

                {company ? (
                  <Podium
                    places={places.slice(0, 3).map((p) => ({
                      name: p.name,
                      note: wordsLabel(p.wordsCount),
                      me: mode === "online" && p.id === playerId,
                    }))}
                  />
                ) : (
                  <div className="inline-flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-card px-4 py-2 text-base">
                    {game.players.map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && <span className="mr-3 text-text-faint">:</span>}
                        <strong className="text-text-primary">{p.name}</strong>{" "}
                        <span className="font-mono font-bold text-accent-soft">{p.wordsCount}</span>
                      </span>
                    ))}
                  </div>
                )}

                {game.finishReason && (
                  <p className="max-w-lg text-base text-text-secondary">
                    {game.finishReason} В цепочке {wordsLabel(game.history.length)}.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {!inCharge ? (
                    <span className="text-base text-text-secondary" role="status">
                      Новую игру начнёт {peers[0]?.name ?? "соперник"}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStartMatch}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-base font-bold text-white hover:bg-accent-hover"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Сыграть ещё раз
                    </button>
                  )}
                  {inCharge && <button
                    type="button"
                    onClick={handleReturnToLobby}
                    className="cursor-pointer rounded-lg border border-border-subtle bg-bg-card px-5 py-2.5 text-base font-medium text-text-primary hover:bg-surface-hover"
                  >
                    В настройки
                  </button>}
                </div>
              </div>
            );
          })()}

          {company && (
            <section className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-card p-4">
              <h2 className="text-base font-semibold text-text-primary">
                {game.phase === "finished"
                  ? "Места"
                  : `В игре ${game.players.filter((p) => p.out === null).length} из ${game.players.length}`}
              </h2>
              <ChainPlayerList
                game={game}
                players={game.phase === "finished" ? places : game.players}
                now={nowTick}
                myId={mode === "online" ? playerId : null}
                places={game.phase === "finished"}
              />
            </section>
          )}

          <AwayNote names={awayNames} />
          {mode === "online" && inCharge && (
            <KickPanel
              people={peers.filter((p) => p.id !== playerId).map((p) => ({ id: p.id, name: peerNames[p.id] ?? p.name }))}
              banned={banned}
              onKick={kick}
              onReturn={(id) => connRef.current?.unkick(id)}
            />
          )}

          {/* История цепочки слов (без повторов) */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-card p-4">
            <div className="flex items-center justify-between text-base">
              <span className="text-base font-semibold text-text-primary">
                Цепочка названных слов ({game.history.length})
              </span>
              {game.phase === "playing" && inCharge && (
                <button
                  type="button"
                  onClick={handleReturnToLobby}
                  className="cursor-pointer text-base text-text-muted hover:text-text-primary"
                >
                  Завершить игру
                </button>
              )}
            </div>

            {game.history.length === 0 ? (
              <p className="text-base text-text-muted">
                {game.phase === "finished"
                  ? "Ни одного слова не назвали."
                  : letterShown
                  ? `Начни цепочку с буквы «${game.currentLetter}»!`
                  : "Сейчас выпадет первая буква."}
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {game.history.map((item, idx) => (
                  <div
                    key={`${item.word}-${idx}`}
                    className="inline-flex items-center gap-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-base">
                      <span className="tabular-nums font-semibold text-text-primary">
                        <span className="text-accent-soft">
                          {item.word.slice(0, 1).toUpperCase()}
                        </span>
                        {item.word.slice(1)}
                      </span>
                      <span className="text-base text-text-muted">
                        ({item.playerName})
                      </span>
                    </span>
                    {idx < game.history.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-text-faint" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const DROP_LETTERS = "АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ";

/** «Барабан»: в начале партии буквы мелькают ~1 секунду и останавливаются на выпавшей. */
function LetterDrop({
  letter,
  settled,
  onSettled,
}: {
  letter: string;
  /** Уже выпала раньше, до обновления страницы: второй раз не крутим. */
  settled: boolean;
  onSettled: () => void;
}) {
  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  });

  const [shown, setShown] = useState<string>(() => (settled ? letter : DROP_LETTERS[0]));
  const [done, setDone] = useState(settled);

  useEffect(() => {
    if (done) return;
    let ticks = 0;
    const id = window.setInterval(() => {
      ticks += 1;
      if (ticks >= 12) {
        window.clearInterval(id);
        setShown(letter);
        setDone(true);
        onSettledRef.current();
        return;
      }
      setShown(DROP_LETTERS[Math.floor(Math.random() * DROP_LETTERS.length)]);
    }, 80);
    return () => window.clearInterval(id);
  }, [letter, done]);

  return (
    <div
      aria-live="polite"
      aria-label={done ? `Выпала буква ${letter}` : "Буква выпадает"}
      className={cn(
        "flex h-24 w-24 items-center justify-center rounded-3xl border-4 tabular-nums text-6xl font-extrabold transition-all",
        done
          ? "scale-110 border-accent bg-accent/10 text-text-primary"
          : "border-border-strong bg-bg-elevated text-text-muted",
      )}
    >
      {shown}
    </div>
  );
}
