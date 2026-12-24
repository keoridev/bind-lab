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
  Clock,
  Copy,
  Dices,
  Heart,
  Info,
  Monitor,
  Play,
  RotateCcw,
  Send,
  SkipForward,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  createPlayerId,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
} from "@/features/word-duel";
import {
  createFreeRoomCode,
  findRoom,
  isSupabaseConfigured,
} from "@/shared/api";
import { ConnectionHelp } from "@/shared/ui";
import {
  cn,
  dedupePlayerNames,
  isRealPlayerName,
  readSharedNick,
  soundSynth,
  writeSharedNick,
} from "@/shared/lib";
import {
  type ChainGameState,
  createLobbyChainState,
  ERROR_TIME_PENALTY_MS,
  expireChainTime,
  MAX_ATTEMPTS,
  MAX_HEARTS,
  pickRandomStartingLetter,
  skipChainTurn,
  startChainMatch,
  submitChainWord,
} from "../model/chainEngine";
import {
  type ChainPresencePeer,
  type ChainRoomConnection,
  joinChainRoom,
} from "../model/chainRealtime";
import {
  CHAIN_CATEGORIES,
  type ChainCategory,
  loadExtendedRussianDictionary,
  pickBotChainWord,
} from "../model/dictionary";

const NICK_KEY_2 = "bindlab-chain-nick-2";
const TIME_OPTIONS_SEC = [60, 90, 120] as const;

function formatChessClock(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  if (totalSec < 15) {
    return `${totalSec.toFixed(1)} с`;
  }
  const whole = Math.ceil(totalSec);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

type ChainMode = "online" | "local" | "bot";

function readStoredName(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeStoredName(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

export function WordChainGame() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRoomParam =
    searchParams.get("game") === "chain"
      ? normalizeRoomCode(searchParams.get("room") ?? "")
      : "";

  const [playerId] = useState<string>(() => createPlayerId());
  const [joinedAt] = useState<number>(() => Date.now());
  const connRef = useRef<ChainRoomConnection | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const turnRef = useRef<HTMLDivElement>(null);
  /** Партия, в которой барабан с первой буквой уже остановился. */
  const [settledDrop, setSettledDrop] = useState<string | null>(null);

  const [mode, setMode] = useState<ChainMode>(
    initialRoomParam || isSupabaseConfigured ? "online" : "local",
  );
  const [playerOneName, setPlayerOneName] = useState(
    () => readSharedNick() || "Игрок 1",
  );
  const [playerTwoName, setPlayerTwoName] = useState(() =>
    readStoredName(NICK_KEY_2, "Игрок 2"),
  );
  const [category, setCategory] = useState<ChainCategory>("all");
  const [initialTimeSec, setInitialTimeSec] = useState<number>(90);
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
  const [game, setGame] = useState<ChainGameState>(createLobbyChainState);
  const [draft, setDraft] = useState("");
  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  const handleNameOneChange = (val: string) => {
    const clean = val.slice(0, 18);
    setPlayerOneName(clean);
    setNameError(false);
    const saved = clean.trim() || "Игрок 1";
    writeSharedNick(saved);
    connRef.current?.updatePresenceName(saved);
  };

  const handleNameTwoChange = (val: string) => {
    const clean = val.slice(0, 18);
    setPlayerTwoName(clean);
    writeStoredName(NICK_KEY_2, clean.trim() || "Игрок 2");
  };

  const leaveOnlineRoom = useCallback(() => {
    connRef.current?.leave();
    connRef.current = null;
    setInRoom(false);
    setConnected(false);
    setRoomCode("");
    setPeers([]);
    setGame(createLobbyChainState());
    setSearchParams({ game: "chain" });
  }, [setSearchParams]);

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
    (code: string) => {
      connRef.current?.leave();
      setRoomCode(code);
      setInRoom(true);
      setGame(createLobbyChainState());
      setSearchParams({ game: "chain", room: code });

      const selfPeer: ChainPresencePeer = {
        id: playerId,
        name: playerOneName.trim() || "Игрок 1",
        joinedAt,
      };
      setPeers([selfPeer]);

      const conn = joinChainRoom(code, selfPeer, {
        onStatus: (ok, reason) => {
          setConnected(ok);
          setConnReason(ok ? undefined : reason);
        },
        onPresence: (list) => {
          setPeers(list.length > 0 ? list : [selfPeer]);
          // Друг переподключился во время партии — первый в комнате досылает ему текущую игру
          const current = gameRef.current;
          if (list[0]?.id === playerId && current.phase !== "lobby") {
            connRef.current?.broadcastState(current);
          }
        },
        onStateSync: (remoteState) => {
          setGame(remoteState);
          setDraft("");
        },
      });
      connRef.current = conn;
    },
    [playerId, playerOneName, joinedAt, setSearchParams],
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
        setJoinError(`Комнаты ${code} нет. Проверь цифры или создай свою.`);
        return;
      }
      if (lookup.kind === "race") {
        toast.info("Это комната «Гонки печати» — открываю её");
        setSearchParams({ game: "race", room: code });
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
    openRoom(code);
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
      () => void connectOnlineRoom(linkRoom),
      0,
    );
    return () => window.clearTimeout(id);
  }, [linkRoom, connectOnlineRoom]);

  useEffect(() => {
    return () => {
      connRef.current?.leave();
      connRef.current = null;
    };
  }, []);

  // Пока барабан крутится, первую букву нигде не показываем
  const dropKey = `${game.players[0].id}-${game.players[1].id}-${game.currentLetter}`;
  const letterShown = game.history.length > 0 || settledDrop === dropKey;

  // Партия началась: показываем, чей ход (на телефоне экран остаётся прокрученным к кнопке)
  useEffect(() => {
    if (game.phase === "playing") {
      turnRef.current?.scrollIntoView({ block: "center" });
    }
  }, [game.phase]);

  // Фокус в поле ввода при смене хода
  useEffect(() => {
    if (game.phase !== "playing") return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 40);
    return () => window.clearTimeout(id);
  }, [game.phase, game.activePlayerIndex]);

  const applyAndSyncState = useCallback(
    (nextState: ChainGameState) => {
      setGame(nextState);
      if (mode === "online" && connRef.current) {
        connRef.current.broadcastState(nextState);
      }
    },
    [mode],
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
        const next = submitChainWord(game, botWord);
        setGame(next);
      } else {
        const next = skipChainTurn(game);
        setGame(next);
      }
    }, 850);

    return () => window.clearTimeout(timerId);
  }, [game, mode]);

  // Шахматные часы: тикают каждые 100 мс только у активного игрока
  useEffect(() => {
    if (game.phase !== "playing") return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowTick(now);

      const cur = gameRef.current;
      if (cur.phase !== "playing" || cur.turnStartedAtMs <= 0) return;
      const active = cur.players[cur.activePlayerIndex];
      const remaining = active.timeLeftMs - (now - cur.turnStartedAtMs);

      // В онлайне истечение фиксирует сам активный игрок, а через +1.2с — страховка от зависания
      const shouldFinalize =
        mode !== "online"
          ? remaining <= 0
          : active.id === playerId
            ? remaining <= 0
            : remaining <= -1200;

      if (shouldFinalize) {
        soundSynth.playError();
        const expired = expireChainTime(cur);
        setGame(expired);
        if (mode === "online" && connRef.current) {
          connRef.current.broadcastState(expired);
        }
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [game.phase, mode, playerId]);

  const handleStartMatch = () => {
    // Буква выпадает сама, первый ход — по жребию: детям не нужно ничего настраивать
    const startIdx: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
    const startingLetter = pickRandomStartingLetter(category);
    const initialTimeMs = initialTimeSec * 1000;
    const startNow = Date.now();
    setNowTick(startNow);

    if (mode === "online") {
      if (peers.length < 2) {
        toast.error("Дождись подключения второго игрока по коду комнаты");
        return;
      }
      if (peers[0].id !== playerId) {
        toast.info(`Игру начинает ${peers[0].name}`);
        return;
      }
      const p0 = peers[0];
      const p1 = peers[1];
      const uniqueNames = dedupePlayerNames([p0, p1]);
      const next = startChainMatch({
        players: [
          { id: p0.id, name: uniqueNames[p0.id] },
          { id: p1.id, name: uniqueNames[p1.id] },
        ],
        startingLetter,
        startingPlayerIndex: startIdx,
        category,
        initialTimeMs,
        nowMs: startNow,
      });
      setDraft("");
      applyAndSyncState(next);
      return;
    }

    if (mode === "bot") {
      const next = startChainMatch({
        players: [
          { id: playerId, name: playerOneName.trim() || "Игрок" },
          { id: "chain-bot", name: "Бот-словесник", isBot: true },
        ],
        startingLetter,
        startingPlayerIndex: startIdx,
        category,
        initialTimeMs,
        nowMs: startNow,
      });
      setDraft("");
      setGame(next);
      return;
    }

    // Вдвоём на 1 ПК
    const next = startChainMatch({
      players: [
        { id: "local-1", name: playerOneName.trim() || "Игрок 1" },
        { id: "local-2", name: playerTwoName.trim() || "Игрок 2" },
      ],
      startingLetter,
      startingPlayerIndex: startIdx,
      category,
      initialTimeMs,
      nowMs: startNow,
    });
    setDraft("");
    setGame(next);
  };

  const activePlayer = game.players[game.activePlayerIndex];
  const canControlCurrentTurn =
    game.phase === "playing" &&
    (mode === "local" ||
      (mode === "bot" && !activePlayer.isBot) ||
      (mode === "online" && activePlayer.id === playerId));

  const myTurn =
    game.phase === "playing" && (mode === "local" || canControlCurrentTurn);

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
      }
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

  const winnerPlayer = game.players.find((p) => p.id === game.winnerId) ?? null;

  return (
    <div className="flex flex-col gap-4">
      {/* Плашка комнаты во время игры */}
      {mode === "online" && inRoom && game.phase !== "lobby" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            {connected ? (
              <Wifi className="h-3.5 w-3.5 text-success" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-warning" />
            )}
            <span className="text-text-secondary">Онлайн-комната:</span>
            <strong className="tabular-nums text-sm text-text-primary">
              {roomCode}
            </strong>
            <span className="text-text-muted">({peers.length}/2 в сети)</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-surface-hover"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-success" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedLink ? "Скопировано" : "Пригласить друга"}
            </button>
            <button
              type="button"
              onClick={leaveOnlineRoom}
              className="cursor-pointer rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-1 text-xs text-text-secondary hover:border-border-strong hover:text-text-primary"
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
              У каждого свой таймер и {MAX_ATTEMPTS} попыток на всю игру. Написал
              слово — твоё время встаёт, идёт время соперника.
            </p>
            <p className="mt-0.5 text-sm text-text-muted">
              Ошибка: −{Math.round(ERROR_TIME_PENALTY_MS / 1000)} сек и −1
              попытка · побеждает тот, кто написал больше слов
            </p>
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
                  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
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
                  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  mode === "online"
                    ? "bg-bg-card text-text-primary shadow-card"
                    : "text-text-secondary hover:text-text-primary",
                )}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>С другом по коду</span>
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
                  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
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
                <span className="text-xs font-semibold text-text-muted">
                  Код комнаты
                </span>
                <div className="tabular-nums text-5xl font-bold tracking-[0.2em] text-text-primary sm:text-6xl">
                  {roomCode}
                </div>
                <p className="max-w-md text-sm text-text-secondary">
                  Назови эти 4 цифры другу или отправь ссылку — он войдёт и
                  можно начинать.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>
                      {copiedLink ? "Ссылка скопирована" : "Скопировать ссылку"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={leaveOnlineRoom}
                    className="cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                  >
                    Выйти из комнаты
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-semibold text-text-secondary">
                  <span>Игроки в комнате ({Math.min(peers.length, 2)}/2)</span>
                  {connected && (
                    <span className="inline-flex items-center gap-1 text-success">
                      <Wifi className="h-3.5 w-3.5 shrink-0" /> на связи
                    </span>
                  )}
                </div>

                {peers.length > 2 && (
                  <p
                    className="rounded-lg bg-warning/15 px-3 py-2 text-xs text-warning"
                    role="status"
                  >
                    В цепочке играют двое. Остальные могут создать свою комнату.
                  </p>
                )}

                <ul className="grid gap-2 sm:grid-cols-2">
                  {peers.map((p, idx) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-elevated px-3.5 py-2.5 text-sm"
                    >
                      <span className="truncate font-medium text-text-primary">
                        {idx + 1}. {peerNames[p.id] ?? p.name}
                        {p.id === playerId && (
                          <span className="ml-1.5 text-xs text-text-muted">
                            (ты)
                          </span>
                        )}
                      </span>
                      <span className="h-2 w-2 shrink-0 rounded-full bg-success" />
                    </li>
                  ))}
                </ul>
              </div>

              {/* Категория слов и банк времени перед стартом в онлайне */}
              <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-text-secondary">
                    Время каждому игроку
                  </span>
                  <div className="inline-flex gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1">
                    {TIME_OPTIONS_SEC.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setInitialTimeSec(sec)}
                        className={cn(
                          "cursor-pointer rounded-lg px-3 py-1 font-mono text-sm font-bold transition-colors",
                          initialTimeSec === sec
                            ? "bg-bg-card text-text-primary shadow-card"
                            : "text-text-secondary hover:text-text-primary",
                        )}
                      >
                        {sec} сек
                      </button>
                    ))}
                  </div>
                </div>

                <span className="text-sm font-semibold text-text-secondary">
                  Категория слов
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {CHAIN_CATEGORIES.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={cn(
                          "flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                          active
                            ? "border-accent bg-accent/10 text-text-primary"
                            : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary",
                        )}
                      >
                        <span className="text-base font-bold">{cat.title}</span>
                        <span className="text-sm leading-snug text-text-muted">
                          {cat.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {peers.length >= 2 && peers[0].id !== playerId ? (
                <div
                  role="status"
                  className="rounded-xl border border-border-subtle bg-bg-elevated px-4 py-3 text-center text-sm text-text-secondary"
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
                    {peers.length >= 2 ? "Начать игру" : "Ждём второго игрока…"}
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
                    className="mb-1.5 block text-sm font-semibold text-text-secondary"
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
                        : "Например, Тимур"
                    }
                    className={cn(
                      "h-12 w-full min-w-0 rounded-xl border bg-bg-elevated px-3.5 text-base text-text-primary focus:outline-none",
                      nameError
                        ? "border-error focus:border-error"
                        : "border-border-subtle focus:border-accent",
                    )}
                  />
                  {nameError && (
                    <p className="mt-1 text-xs text-error">
                      Без имени соперник не поймёт, кто ты.
                    </p>
                  )}
                </div>

                {mode === "local" && (
                  <div className="min-w-0">
                    <label
                      htmlFor="chain-p2"
                      className="mb-1.5 block text-sm font-semibold text-text-secondary"
                    >
                      Имя 2-го игрока
                    </label>
                    <input
                      id="chain-p2"
                      type="text"
                      value={playerTwoName}
                      onChange={(e) => handleNameTwoChange(e.target.value)}
                      placeholder="Например, Алина"
                      className="h-12 w-full min-w-0 rounded-xl border border-border-subtle bg-bg-elevated px-3.5 text-base text-text-primary focus:border-accent focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* Время каждому игроку (шахматные часы) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-text-secondary">
                  Время каждому на всю игру
                </span>
                <div className="inline-flex gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1">
                  {TIME_OPTIONS_SEC.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setInitialTimeSec(sec)}
                      className={cn(
                        "cursor-pointer rounded-lg px-3 py-1.5 font-mono text-sm font-bold transition-colors",
                        initialTimeSec === sec
                          ? "bg-bg-card text-text-primary shadow-card"
                          : "text-text-secondary hover:text-text-primary",
                      )}
                    >
                      {sec} сек
                    </button>
                  ))}
                </div>
              </div>

              {/* Категория слов */}
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-text-secondary">
                  Категория слов
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {CHAIN_CATEGORIES.map((cat) => {
                    const active = category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={cn(
                          "flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                          active
                            ? "border-accent bg-accent/10 text-text-primary"
                            : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary",
                        )}
                      >
                        <span className="text-base font-bold">{cat.title}</span>
                        <span className="text-sm leading-snug text-text-muted">
                          {cat.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Действие: вход/создание комнаты или сразу старт */}
              {mode === "online" ? (
                <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
                  <div className="flex flex-col gap-2">
                    <span className="text-sm font-semibold text-text-secondary">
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
                        className="h-12 shrink-0 cursor-pointer rounded-xl bg-accent px-5 text-sm font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {checking ? "Ищу…" : "Войти"}
                      </button>
                    </div>
                    {joinError && (
                      <p
                        role="alert"
                        className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-sm font-semibold text-error"
                      >
                        {joinError}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-text-faint">
                    <span className="h-px flex-1 bg-border-subtle" />
                    <span>или</span>
                    <span className="h-px flex-1 bg-border-subtle" />
                  </div>

                  <button
                    type="button"
                    onClick={() => void createOnlineRoom()}
                    disabled={checking}
                    className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-bg-elevated px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-hover"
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

          <p className="text-center text-sm text-text-muted">
            Буква выпадает сама. Слово на Ь, Ъ, Ы — берём букву перед ней (соль
            → Л).
          </p>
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
                {mode !== "local" && !myTurn
                  ? "Подожди, пока он назовёт слово"
                  : "Назови слово на букву ниже"}
              </span>
              {game.history.length === 0 && (
                <span
                  className={cn(
                    "mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold",
                    myTurn ? "bg-black/20" : "bg-accent/15 text-accent-soft",
                  )}
                >
                  <Dices className="h-4 w-4 shrink-0" />
                  <span>Первым ходит {activePlayer.name} — так выпал жребий</span>
                </span>
              )}
            </div>
          )}

          {/* Карточки двух игроков: шахматный таймер, счёт слов, 5 попыток НА ВСЮ ИГРУ и 3 сердечка */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {game.players.map((p, idx) => {
              const isTurn =
                game.phase === "playing" && game.activePlayerIndex === idx;
              const isWinner =
                game.phase === "finished" && game.winnerId === p.id;
              const elapsedThisTurn =
                isTurn && game.turnStartedAtMs > 0
                  ? Math.max(0, nowTick - game.turnStartedAtMs)
                  : 0;
              const liveTimeMs =
                game.phase === "playing"
                  ? Math.max(0, p.timeLeftMs - elapsedThisTurn)
                  : p.timeLeftMs;
              const timeLow = liveTimeMs <= 12_000;
              const timePct = Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    (liveTimeMs / Math.max(1000, game.initialTimeMs)) * 100,
                  ),
                ),
              );

              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border-2 p-4 transition-colors",
                    isTurn
                      ? "border-accent bg-accent/[0.08]"
                      : isWinner
                        ? "border-success/60 bg-success/[0.06]"
                        : "border-border-subtle bg-bg-card",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-lg font-bold text-text-primary">
                        {p.name}
                      </span>
                      {mode === "online" && p.id === playerId && (
                        <span className="text-sm text-text-muted">(ты)</span>
                      )}
                    </div>

                    {/* Шахматный таймер игрока */}
                    <div
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-base font-extrabold tabular-nums",
                        isTurn && timeLow
                          ? "animate-pulse border-error bg-error/15 text-error"
                          : isTurn
                            ? "border-accent bg-accent text-white"
                            : "border-border-subtle bg-bg-elevated text-text-secondary",
                      )}
                    >
                      <Clock className="h-4 w-4 shrink-0" />
                      <span>{formatChessClock(liveTimeMs)}</span>
                    </div>
                  </div>

                  {/* Полоска оставшегося времени */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
                    <div
                      style={{ width: `${timePct}%` }}
                      className={cn(
                        "h-full rounded-full transition-all duration-100",
                        timeLow
                          ? "bg-error"
                          : isTurn
                            ? "bg-accent"
                            : "bg-text-muted/60",
                      )}
                    />
                  </div>

                  <div className="flex flex-col gap-2 text-sm">
                    {/* Счёт написанных слов + статус хода */}
                    <div className="flex items-center justify-between">
                      <span className="text-text-secondary">
                        Написано слов:{" "}
                        <strong className="font-mono text-base text-text-primary">
                          {p.wordsCount}
                        </strong>
                      </span>
                      {isTurn ? (
                        <span className="text-xs font-semibold text-accent-soft">
                          Время идёт…
                        </span>
                      ) : game.phase === "playing" ? (
                        <span className="text-xs text-text-muted">
                          Таймер на паузе
                        </span>
                      ) : isWinner ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-success">
                          <Trophy className="h-3.5 w-3.5" /> Победитель
                        </span>
                      ) : null}
                    </div>

                    {/* 5 попыток НА ВСЮ ИГРУ (у каждого игрока свои) */}
                    <div className="flex items-center gap-2">
                      <span className="w-20 shrink-0 text-text-secondary">
                        Попытки
                      </span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: MAX_ATTEMPTS }).map((_, aIdx) => {
                          const left = aIdx < p.attemptsLeft;
                          return (
                            <span
                              key={aIdx}
                              className={cn(
                                "h-3 w-5 rounded-sm transition-colors",
                                left ? "bg-accent" : "bg-border-strong/40",
                              )}
                            />
                          );
                        })}
                      </div>
                      <span className="ml-auto font-mono text-sm font-bold text-text-primary">
                        {p.attemptsLeft}/{MAX_ATTEMPTS}
                      </span>
                    </div>

                    {/* 3 сердечка на пропуск */}
                    <div className="flex items-center gap-2">
                      <span className="w-20 shrink-0 text-text-secondary">
                        Пропуски
                      </span>
                      <div
                        className="flex items-center gap-1"
                        role="img"
                        aria-label={`Сердечек: ${p.hearts} из ${MAX_HEARTS}`}
                      >
                        {Array.from({ length: MAX_HEARTS }).map((_, hIdx) => {
                          const alive = hIdx < p.hearts;
                          return (
                            <Heart
                              key={hIdx}
                              className={cn(
                                "h-5 w-5 transition-all",
                                alive
                                  ? "fill-[#e0303a] text-[#e0303a]"
                                  : "text-text-faint opacity-40",
                              )}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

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
                    className="inline-flex h-14 cursor-pointer items-center justify-center gap-1.5 rounded-xl border whitespace-nowrap border-border-subtle bg-bg-elevated px-3 sm:px-4 text-sm font-semibold text-text-secondary transition-colors hover:border-error/60 hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <SkipForward className="h-4 w-4" />
                    Пропустить (-1)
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
            const didViewerWin =
              mode !== "local" && game.winnerId === playerId;
            const didViewerLose =
              mode !== "local" && game.winnerId !== null && game.winnerId !== playerId;
            const loserPlayer =
              game.players.find((p) => p.id === game.loserId) ?? null;

            const headline =
              mode === "online"
                ? didViewerWin
                  ? "Победа! Друг проиграл"
                  : "В этот раз не вышло"
                : mode === "bot"
                  ? didViewerWin
                    ? "Победа! Бот проиграл"
                    : "В этот раз не вышло"
                  : `Победил ${winnerPlayer?.name ?? "Игрок"}${
                      loserPlayer ? ` — ${loserPlayer.name} проиграл` : ""
                    }!`;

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

                {/* Табло по количеству написанных слов */}
                <div className="inline-flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-card px-4 py-2 text-sm">
                  <span>
                    <strong className="text-text-primary">
                      {game.players[0].name}:
                    </strong>{" "}
                    <span className="font-mono font-bold text-accent-soft">
                      {game.players[0].wordsCount}
                    </span>{" "}
                    сл.
                  </span>
                  <span className="text-text-faint">:</span>
                  <span>
                    <strong className="text-text-primary">
                      {game.players[1].name}:
                    </strong>{" "}
                    <span className="font-mono font-bold text-accent-soft">
                      {game.players[1].wordsCount}
                    </span>{" "}
                    сл.
                  </span>
                </div>

                {game.finishReason && (
                  <p className="max-w-lg text-base text-text-secondary">
                    {game.finishReason} Всего в цепочке:{" "}
                    <strong className="text-text-primary">
                      {game.history.length}
                    </strong>{" "}
                    слов.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {mode === "online" && peers[0]?.id !== playerId ? (
                    <span className="text-xs text-text-secondary" role="status">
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
                  <button
                    type="button"
                    onClick={handleReturnToLobby}
                    className="cursor-pointer rounded-lg border border-border-subtle bg-bg-card px-5 py-2.5 text-base font-medium text-text-primary hover:bg-surface-hover"
                  >
                    В настройки
                  </button>
                </div>
              </div>
            );
          })()}

          {/* История цепочки слов (без повторов) */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-card p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-base font-semibold text-text-primary">
                Цепочка названных слов ({game.history.length})
              </span>
              {game.phase === "playing" && (
                <button
                  type="button"
                  onClick={handleReturnToLobby}
                  className="cursor-pointer text-sm text-text-muted hover:text-text-primary"
                >
                  Завершить и сменить букву
                </button>
              )}
            </div>

            {game.history.length === 0 ? (
              <p className="text-sm text-text-muted">
                Пока не названо ни одного слова. {" "}
                {letterShown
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
                      <span className="text-xs text-text-muted">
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
  onSettled,
}: {
  letter: string;
  onSettled: () => void;
}) {
  const onSettledRef = useRef(onSettled);
  useEffect(() => {
    onSettledRef.current = onSettled;
  });

  const [shown, setShown] = useState<string>(() => DROP_LETTERS[0]);
  const [done, setDone] = useState(false);

  useEffect(() => {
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
  }, [letter]);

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
