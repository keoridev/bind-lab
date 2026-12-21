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
import { isSupabaseConfigured } from "@/shared/api";
import { ConnectionHelp } from "@/shared/ui";
import { cn, dedupePlayerNames, isRealPlayerName, soundSynth } from "@/shared/lib";
import {
  type ChainGameState,
  createLobbyChainState,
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
  pickBotChainWord,
} from "../model/dictionary";

const NICK_KEY_1 = "bindlab-chain-nick-1";
const NICK_KEY_2 = "bindlab-chain-nick-2";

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

  const [mode, setMode] = useState<ChainMode>(
    initialRoomParam || isSupabaseConfigured ? "online" : "local"
  );
  const [playerOneName, setPlayerOneName] = useState(() =>
    readStoredName(NICK_KEY_1, "Игрок 1")
  );
  const [playerTwoName, setPlayerTwoName] = useState(() =>
    readStoredName(NICK_KEY_2, "Игрок 2")
  );
  const [category, setCategory] = useState<ChainCategory>("all");

  // Онлайн-комната
  const [roomCode, setRoomCode] = useState(initialRoomParam);
  const [joinInput, setJoinInput] = useState(initialRoomParam);
  const [inRoom, setInRoom] = useState(false);
  const [connected, setConnected] = useState(false);
  const [connReason, setConnReason] = useState<string | undefined>();
  const [copiedLink, setCopiedLink] = useState(false);
  const [peers, setPeers] = useState<ChainPresencePeer[]>([]);
  const [nameError, setNameError] = useState(false);
  const peerNames = useMemo(() => dedupePlayerNames(peers), [peers]);
  // Если имя уже сохранено, по ссылке входим сразу; иначе ребёнок сначала пишет имя
  const [autoJoinOk] = useState(() => isRealPlayerName(readStoredName(NICK_KEY_1, "")));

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
    writeStoredName(NICK_KEY_1, saved);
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

  const connectOnlineRoom = useCallback(
    (rawCode: string) => {
      if (!isRealPlayerName(playerOneName)) {
        setNameError(true);
        toast.error("Сначала напиши своё имя");
        document.getElementById("chain-p1")?.focus();
        return;
      }
      const code = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(code)) {
        toast.error(`Код комнаты — ${ROOM_CODE_LENGTH} цифры, например 4821`);
        return;
      }
      if (!isSupabaseConfigured) {
        toast.error(
          "Онлайн-комнаты недоступны без Supabase — выбери режим на 1 ПК или с ботом"
        );
        return;
      }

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
    [playerId, playerOneName, joinedAt, setSearchParams]
  );

  // Автоподключение по ссылке /games?game=chain&room=XXXXX
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (
      autoJoinedRef.current ||
      !initialRoomParam ||
      !isSupabaseConfigured ||
      !autoJoinOk
    ) {
      return;
    }
    autoJoinedRef.current = true;
    const id = window.setTimeout(
      () => connectOnlineRoom(initialRoomParam),
      0
    );
    return () => window.clearTimeout(id);
  }, [initialRoomParam, connectOnlineRoom, autoJoinOk]);

  useEffect(() => {
    return () => {
      connRef.current?.leave();
      connRef.current = null;
    };
  }, []);

  // Фокус в поле ввода при смене хода
  useEffect(() => {
    if (game.phase !== "playing") return;
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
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
    [mode]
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
        game.usedWords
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

  const handleStartMatch = () => {
    // Буква выпадает сама, первый ход — по жребию: детям не нужно ничего настраивать
    const startIdx: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
    const startingLetter = pickRandomStartingLetter(category);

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

  const handleSubmitWord = (e: FormEvent) => {
    e.preventDefault();
    if (!canControlCurrentTurn) return;

    const prevHistoryLen = game.history.length;
    const next = submitChainWord(game, draft);

    if (next.history.length > prevHistoryLen) {
      soundSynth.playSuccess();
      setDraft("");
    } else if (next.lastFeedback?.kind === "error" || next.lastFeedback?.kind === "skip") {
      soundSynth.playError();
      if (next.activePlayerIndex !== game.activePlayerIndex || next.phase === "finished") {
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
      {/* Плашка комнаты если в онлайне */}
      {mode === "online" && inRoom && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            {connected ? (
              <Wifi className="h-3.5 w-3.5 text-success" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-warning" />
            )}
            <span className="text-text-secondary">Онлайн-комната:</span>
            <strong className="font-mono text-sm tracking-widest text-text-primary">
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
        <ConnectionHelp reason={connReason} onRetry={() => connectOnlineRoom(roomCode)} />
      )}

      {/* ===== ЭКРАН 1: НАСТРОЙКА ПЕРЕД ИГРОЙ (ЛОББИ) ===== */}
      {game.phase === "lobby" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
          {/* Левая карточка: параметры партии */}
          <div className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-card p-4">
            {/* Формат игры */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Как играем
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (inRoom) leaveOnlineRoom();
                    setMode("local");
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors",
                    mode === "local"
                      ? "border-accent bg-accent/10 text-text-primary"
                      : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Вдвоём на 1 ПК
                </button>
                <button
                  type="button"
                  onClick={() => setMode("online")}
                  className={cn(
                    "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors",
                    mode === "online"
                      ? "border-accent bg-accent/10 text-text-primary"
                      : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Users className="h-3.5 w-3.5" />
                  С другом по коду
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (inRoom) leaveOnlineRoom();
                    setMode("bot");
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors",
                    mode === "bot"
                      ? "border-accent bg-accent/10 text-text-primary"
                      : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Bot className="h-3.5 w-3.5" />
                  Против бота
                </button>
              </div>
            </div>

            {/* Имена игроков */}
            <div
              className={cn(
                "grid gap-2.5",
                mode === "local" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
              )}
            >
              <div>
                <label
                  htmlFor="chain-p1"
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-text-muted"
                >
                  {mode === "local" ? "Имя 1-го игрока" : "Твоё имя"}
                </label>
                <input
                  id="chain-p1"
                  type="text"
                  value={playerOneName}
                  onChange={(e) => handleNameOneChange(e.target.value)}
                  aria-invalid={nameError}
                  placeholder={mode === "online" ? "Напиши, как тебя зовут" : "Например, Тимур"}
                  className={cn(
                    "h-9 w-full rounded-lg border bg-bg-elevated px-3 text-sm text-text-primary focus:outline-none",
                    nameError
                      ? "border-error focus:border-error"
                      : "border-border-subtle focus:border-border-strong"
                  )}
                />
                {nameError && (
                  <p className="mt-1 text-[11px] text-error">
                    Без имени соперник не поймёт, кто ты.
                  </p>
                )}
              </div>

              {mode === "local" && (
                <div>
                  <label
                    htmlFor="chain-p2"
                    className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-text-muted"
                  >
                    Имя 2-го игрока
                  </label>
                  <input
                    id="chain-p2"
                    type="text"
                    value={playerTwoName}
                    onChange={(e) => handleNameTwoChange(e.target.value)}
                    placeholder="Например, Алина"
                    className="h-9 w-full rounded-lg border border-border-subtle bg-bg-elevated px-3 text-sm text-text-primary focus:border-border-strong focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Тема словаря */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Категория слов
              </div>
              <div className="grid grid-cols-2 gap-2">
                {CHAIN_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={cn(
                        "flex cursor-pointer flex-col gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors",
                        active
                          ? "border-accent bg-accent/10 text-text-primary"
                          : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary"
                      )}
                    >
                      <span className="text-xs font-semibold">{cat.title}</span>
                      <span className="text-[11px] leading-snug text-text-muted">
                        {cat.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Правая карточка: правила + старт или вход в онлайн-комнату */}
          <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-card p-4">
            <div className="text-sm font-semibold text-text-primary">
              Правила «Цепочки слов»
            </div>
            <ul className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-bg-elevated p-3 text-xs leading-relaxed text-text-secondary">
              <li className="flex items-start gap-2">
                <span className="mt-0.5 font-mono font-bold text-accent-soft">
                  1.
                </span>
                <span>
                  Буква выпадает сама. Первый пишет слово на неё (
                  <strong className="text-text-primary">К → карандаш</strong>),
                  второй — на последнюю букву (
                  <strong className="text-text-primary">Ш → школа</strong>).
                  Если слово кончается на Ь, Ъ или Ы — берём букву перед ней (
                  <strong className="text-text-primary">соль → Л</strong>).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 font-mono font-bold text-accent-soft">
                  2.
                </span>
                <span>
                  <strong className="text-text-primary">Без повторов:</strong>{" "}
                  слово, которое уже называли в этом раунде, вводить повторно
                  нельзя.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-0.5 font-mono font-bold text-accent-soft">
                  3.
                </span>
                <span>
                  На каждый ход даётся{" "}
                  <strong className="text-text-primary">
                    {MAX_ATTEMPTS} попыток
                  </strong>{" "}
                  на правильное написание и{" "}
                  <strong className="text-text-primary">
                    {MAX_HEARTS} сердечка
                  </strong>{" "}
                  на пропуск трудного слова.
                </span>
              </li>
            </ul>

            {mode === "online" && !inRoom ? (
              <div className="mt-auto flex flex-col gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => connectOnlineRoom(generateRoomCode())}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <Users className="h-4 w-4" />
                  Создать комнату для игры
                </button>

                <div className="flex items-center gap-2 text-[11px] text-text-faint">
                  <span className="h-px flex-1 bg-border-subtle" />
                  <span>или введи 4 цифры от друга</span>
                  <span className="h-px flex-1 bg-border-subtle" />
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    aria-label="Код комнаты"
                    value={joinInput}
                    onChange={(e) => setJoinInput(normalizeRoomCode(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") connectOnlineRoom(joinInput);
                    }}
                    placeholder="1234"
                    className="h-11 flex-1 rounded-lg border border-border-subtle bg-bg-elevated px-3 text-center font-mono text-xl font-bold tracking-[0.4em] text-text-primary focus:border-border-strong focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => connectOnlineRoom(joinInput)}
                    className="cursor-pointer rounded-lg border border-border-strong bg-bg-elevated px-3.5 text-xs font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    Войти
                  </button>
                </div>
              </div>
            ) : mode === "online" && inRoom ? (
              <div className="mt-auto flex flex-col gap-2.5 pt-2">
                <div className="text-xs font-semibold text-text-secondary">
                  Игроки в комнате ({Math.min(peers.length, 2)}/2):
                </div>
                {peers.length > 2 && (
                  <p className="rounded-lg bg-warning/15 px-3 py-2 text-[11px] text-warning" role="status">
                    В «Слове» играют двое. Остальные могут смотреть, а для своей игры пусть
                    создадут новую комнату.
                  </p>
                )}
                <ul className="flex flex-col gap-1.5">
                  {peers.map((p, idx) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium text-text-primary">
                        {idx + 1}. {peerNames[p.id] ?? p.name}
                        {p.id === playerId && (
                          <span className="ml-1.5 text-[11px] text-text-muted">
                            (ты)
                          </span>
                        )}
                      </span>
                      <span className="h-2 w-2 rounded-full bg-success" />
                    </li>
                  ))}
                </ul>

                {peers.length >= 2 && peers[0].id !== playerId ? (
                  <div
                    role="status"
                    className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2.5 text-center text-xs text-text-secondary"
                  >
                    Ждём, пока {peers[0].name} начнёт игру…
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={peers.length < 2}
                    onClick={handleStartMatch}
                    className={cn(
                      "inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors",
                      peers.length >= 2
                        ? "cursor-pointer bg-accent text-white hover:bg-accent-hover"
                        : "cursor-not-allowed border border-border-subtle bg-bg-elevated text-text-muted"
                    )}
                  >
                    <Play className="h-4 w-4" />
                    {peers.length >= 2
                      ? "Начать игру"
                      : "Ждём второго игрока…"}
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-auto pt-2">
                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4" />
                  Начать игру
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== ЭКРАН 2 и 3: ИГРА И ИТОГИ ===== */}
      {game.phase !== "lobby" && (
        <div className="flex flex-col gap-4">
          {/* Карточки двух игроков с 3 сердечками и 5 попытками */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {game.players.map((p, idx) => {
              const isTurn =
                game.phase === "playing" && game.activePlayerIndex === idx;
              const isWinner =
                game.phase === "finished" && game.winnerId === p.id;
              return (
                <div
                  key={p.id}
                  className={cn(
                    "flex flex-col gap-2.5 rounded-xl border p-4 transition-colors",
                    isTurn
                      ? "border-accent bg-accent/[0.06]"
                      : isWinner
                        ? "border-success/60 bg-success/[0.06]"
                        : "border-border-subtle bg-bg-card"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate text-sm font-bold text-text-primary">
                        {p.name}
                      </span>
                      {mode === "online" && p.id === playerId && (
                        <span className="text-[11px] text-text-muted">(ты)</span>
                      )}
                    </div>

                    {isTurn && (
                      <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">
                        Ходит сейчас
                      </span>
                    )}
                    {isWinner && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
                        <Trophy className="h-3 w-3" />
                        Победитель
                      </span>
                    )}
                  </div>

                  {/* 3 сердечка */}
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="text-text-muted">Сердечки:</span>
                      <div
                        className="flex items-center gap-1"
                        aria-label={`Сердечек: ${p.hearts} из ${MAX_HEARTS}`}
                      >
                        {Array.from({ length: MAX_HEARTS }).map((_, hIdx) => {
                          const alive = hIdx < p.hearts;
                          return (
                            <Heart
                              key={hIdx}
                              className={cn(
                                "h-4 w-4 transition-all",
                                alive
                                  ? "fill-error text-error"
                                  : "text-text-faint opacity-40"
                              )}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* 5 попыток активного игрока */}
                    {isTurn ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-text-muted">Попытки:</span>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: MAX_ATTEMPTS }).map(
                            (_, aIdx) => {
                              const left = aIdx < game.attemptsLeft;
                              return (
                                <span
                                  key={aIdx}
                                  className={cn(
                                    "h-2 w-3.5 rounded-sm transition-colors",
                                    left ? "bg-accent" : "bg-border-subtle"
                                  )}
                                />
                              );
                            }
                          )}
                        </div>
                        <span className="font-mono font-semibold text-text-primary">
                          {game.attemptsLeft}/{MAX_ATTEMPTS}
                        </span>
                      </div>
                    ) : (
                      <span className="font-mono text-[11px] text-text-muted">
                        Слов:{" "}
                        {
                          game.history.filter((h) => h.playerId === p.id)
                            .length
                        }
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Центральная арена ввода слова */}
          {game.phase === "playing" && (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-border-subtle bg-bg-card p-5 sm:p-6">
              <div className="flex flex-col items-center gap-1.5 text-center">
                <div className="text-xs font-medium text-text-secondary">
                  Ходит{" "}
                  <strong className="text-text-primary">
                    {activePlayer.name}
                  </strong>{" "}
                  — напиши слово на букву:
                </div>
                {game.history.length === 0 ? (
                  <LetterDrop key={`${game.players[0].id}-${game.players[1].id}-${game.currentLetter}`} letter={game.currentLetter} />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-accent bg-accent/10 font-mono text-3xl font-extrabold text-text-primary">
                    {game.currentLetter}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSubmitWord}
                className="flex w-full max-w-[520px] flex-col gap-2.5 sm:flex-row"
              >
                <input
                  ref={inputRef}
                  type="text"
                  autoFocus
                  disabled={!canControlCurrentTurn}
                  spellCheck={false}
                  autoComplete="off"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    canControlCurrentTurn
                      ? `Слово на «${game.currentLetter}» (например, ${
                          game.currentLetter === "К"
                            ? "карандаш"
                            : `на букву ${game.currentLetter}`
                        })...`
                      : `Ждём ход игрока ${activePlayer.name}...`
                  }
                  className="h-11 flex-1 rounded-xl border border-border-strong bg-bg-elevated px-4 font-mono text-base font-semibold text-text-primary focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={!canControlCurrentTurn}
                    className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Ответить
                  </button>

                  <button
                    type="button"
                    disabled={!canControlCurrentTurn}
                    onClick={handleSkipTurn}
                    title="Пропустить слово и потерять 1 сердечко"
                    className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-bg-elevated px-3 text-xs font-semibold text-text-secondary transition-colors hover:border-error/60 hover:text-error disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Пропустить (-1)
                  </button>
                </div>
              </form>

              {/* Живая подсказка / причина ошибки */}
              {game.lastFeedback && (
                <div
                  className={cn(
                    "flex w-full max-w-[520px] items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed",
                    game.lastFeedback.kind === "ok" &&
                      "border-success/40 bg-success/[0.08] text-text-primary",
                    game.lastFeedback.kind === "error" &&
                      "border-error/40 bg-error/[0.08] text-text-primary",
                    game.lastFeedback.kind === "skip" &&
                      "border-warning/40 bg-warning/[0.08] text-text-primary",
                    game.lastFeedback.kind === "info" &&
                      "border-border-subtle bg-bg-elevated text-text-secondary"
                  )}
                >
                  {game.lastFeedback.kind === "ok" && (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  )}
                  {game.lastFeedback.kind === "error" && (
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-error" />
                  )}
                  {(game.lastFeedback.kind === "skip" ||
                    game.lastFeedback.kind === "info") && (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" />
                  )}
                  <span>{game.lastFeedback.text}</span>
                </div>
              )}
            </div>
          )}

          {/* Экран завершения партии */}
          {game.phase === "finished" && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-success/40 bg-success/[0.06] p-6 text-center">
              <Trophy className="h-8 w-8 text-warning" />
              <h2 className="text-lg font-bold text-text-primary">
                Побеждает {winnerPlayer?.name ?? "Игрок"}!
              </h2>
              {game.finishReason && (
                <p className="text-xs text-text-secondary">
                  {game.finishReason} Собрана цепочка из{" "}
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
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Сыграть ещё раз
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleReturnToLobby}
                  className="cursor-pointer rounded-lg border border-border-subtle bg-bg-card px-4 py-2 text-xs font-medium text-text-primary hover:bg-surface-hover"
                >
                  Выбрать другую букву
                </button>
              </div>
            </div>
          )}

          {/* История цепочки слов (без повторов) */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-card p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-text-primary">
                Цепочка названных слов ({game.history.length})
              </span>
              {game.phase === "playing" && (
                <button
                  type="button"
                  onClick={handleReturnToLobby}
                  className="cursor-pointer text-[11px] text-text-muted hover:text-text-primary"
                >
                  Завершить и сменить букву
                </button>
              )}
            </div>

            {game.history.length === 0 ? (
              <p className="text-xs text-text-muted">
                Пока не названо ни одного слова. Начни цепочку с буквы «
                {game.currentLetter}»!
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {game.history.map((item, idx) => (
                  <div
                    key={`${item.word}-${idx}`}
                    className="inline-flex items-center gap-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-1 text-xs">
                      <span className="font-mono font-semibold text-text-primary">
                        <span className="text-accent-soft">
                          {item.word.slice(0, 1).toUpperCase()}
                        </span>
                        {item.word.slice(1)}
                      </span>
                      <span className="text-[10px] text-text-muted">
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
function LetterDrop({ letter }: { letter: string }) {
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
        "flex h-16 w-16 items-center justify-center rounded-2xl border-2 font-mono text-3xl font-extrabold transition-all",
        done
          ? "scale-110 border-accent bg-accent/10 text-text-primary"
          : "border-border-strong bg-bg-elevated text-text-muted",
      )}
    >
      {shown}
    </div>
  );
}
