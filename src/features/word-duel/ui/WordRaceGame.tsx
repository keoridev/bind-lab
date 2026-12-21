import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Eye,
  Flag,
  Play,
  RotateCcw,
  Trophy,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { isSupabaseConfigured } from "@/shared/api";
import {
  cleanPlayerName,
  cn,
  dedupePlayerNames,
  isRealPlayerName,
  PLAYER_NAME_MAX,
  soundSynth,
} from "@/shared/lib";
import {
  createPlayerId,
  type DuelPhase,
  type DuelPlayerState,
  type DuelPresenceMeta,
  type DuelRoomConnection,
  type DuelRoundConfig,
  joinDuelRoom,
} from "../model/duelClient";
import {
  generateRoomCode,
  generateRoundWords,
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  getWordPack,
  WORD_PACKS,
  type WordPackId,
} from "../model/wordPacks";

const NICK_STORAGE_KEY = "bindlab-duel-nick";
const WORD_COUNTS = [10, 15, 25] as const;

type GameMode = "friend" | "bot";
type BotDifficulty = "calm" | "fast" | "pro";

const BOT_SPEED_WPM: Record<BotDifficulty, { label: string; wpm: number }> = {
  calm: { label: "Спокойный", wpm: 24 },
  fast: { label: "Быстрый", wpm: 42 },
  pro: { label: "Чемпион", wpm: 62 },
};

/** Сохранённое имя. «Игрок» и пустое имя не считаются: ребёнок должен назваться сам. */
function readNick(): string {
  try {
    const saved = localStorage.getItem(NICK_STORAGE_KEY) ?? "";
    return isRealPlayerName(saved) ? cleanPlayerName(saved) : "";
  } catch {
    return "";
  }
}

function saveNick(name: string) {
  try {
    localStorage.setItem(NICK_STORAGE_KEY, name);
  } catch {
    // ignore
  }
}

function formatFinishMs(ms: number): string {
  return `${(ms / 1000).toFixed(1)} с`;
}

export function WordRaceGame() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialRoom =
    searchParams.get("game") !== "chain"
      ? normalizeRoomCode(searchParams.get("room") ?? "")
      : "";

  const [playerId] = useState<string>(() => createPlayerId());
  const connRef = useRef<DuelRoomConnection | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number>(0);

  const [nickname, setNickname] = useState(readNick);
  const [nameError, setNameError] = useState(false);
  // Если имя уже сохранено, по ссылке входим сразу; иначе ребёнок сначала пишет имя
  const [autoJoinOk] = useState(() => readNick() !== "");
  const [gameMode, setGameMode] = useState<GameMode>(
    initialRoom ? "friend" : isSupabaseConfigured ? "friend" : "bot"
  );
  const [packId, setPackId] = useState<WordPackId>("words");
  const [wordCount, setWordCount] = useState<number>(15);
  const [botDiff, setBotDiff] = useState<BotDifficulty>("calm");

  // Состояние комнаты
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [joinInput, setJoinInput] = useState(initialRoom);
  const [inRoom, setInRoom] = useState(false);
  const [connected, setConnected] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  // Ведущий — тот, кто создал комнату: только он запускает гонки
  const [isHost, setIsHost] = useState(false);
  const [hostInfo, setHostInfo] = useState<{ id: string; name: string } | null>(null);
  const [spectating, setSpectating] = useState(false);
  const spectatingRef = useRef(false);
  const isHostRef = useRef(false);

  // Состояние гонки
  const [phase, setPhase] = useState<DuelPhase>("lobby");
  const [countdown, setCountdown] = useState(3);
  const [words, setWords] = useState<string[]>([]);
  const [players, setPlayers] = useState<Record<string, DuelPlayerState>>({});

  // Локальный ввод
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctChars, setCorrectChars] = useState(0);
  const [wrongInput, setWrongInput] = useState(false);

  const presenceMeta = useCallback(
    (name: string): DuelPresenceMeta => ({
      name: cleanPlayerName(name) || "Игрок",
      host: isHostRef.current,
      spectator: spectatingRef.current,
    }),
    []
  );

  const updateNick = (val: string) => {
    const clean = val.slice(0, PLAYER_NAME_MAX);
    setNickname(clean);
    setNameError(false);
    saveNick(cleanPlayerName(clean));
    connRef.current?.updatePresence(presenceMeta(clean));
  };

  const toggleSpectating = (on: boolean) => {
    spectatingRef.current = on;
    setSpectating(on);
    connRef.current?.updatePresence(presenceMeta(nickname));
    // Наблюдатель не участвует в гонке: убираем себя из списка бегущих
    setPlayers((prev) => {
      if (on) {
        const rest = { ...prev };
        delete rest[playerId];
        return rest;
      }
      return {
        ...prev,
        [playerId]: prev[playerId] ?? {
          id: playerId,
          name: cleanPlayerName(nickname) || "Игрок",
          progress: 0,
          wordIndex: 0,
          wpm: 0,
          accuracy: 100,
          finishedMs: null,
        },
      };
    });
  };

  const leaveRoom = useCallback(() => {
    connRef.current?.leave();
    connRef.current = null;
    setInRoom(false);
    setConnected(false);
    setIsHost(false);
    isHostRef.current = false;
    setHostInfo(null);
    setSpectating(false);
    spectatingRef.current = false;
    setRoomCode("");
    setPlayers({});
    setPhase("lobby");
    setSearchParams({ game: "race" });
  }, [setSearchParams]);

  const beginRound = useCallback(
    (config: DuelRoundConfig, includeBot: boolean) => {
      const roundWords = generateRoundWords(
        config.packId,
        config.wordCount,
        config.seed
      );
      setPackId(config.packId);
      setWordCount(config.wordCount);
      setWords(roundWords);
      setWordIdx(0);
      setTyped("");
      setTotalKeystrokes(0);
      setCorrectChars(0);
      setWrongInput(false);
      setCountdown(3);
      setPhase("countdown");

      const selfName = nickname.trim() || "Игрок";
      setPlayers((prev) => {
        const next: Record<string, DuelPlayerState> = {};
        for (const p of Object.values(prev)) {
          if (p.isBot && !includeBot) continue;
          next[p.id] = {
            ...p,
            progress: 0,
            wordIndex: 0,
            wpm: 0,
            accuracy: 100,
            finishedMs: null,
          };
        }
        if (!spectatingRef.current) {
          next[playerId] = {
            id: playerId,
            name: selfName,
            progress: 0,
            wordIndex: 0,
            wpm: 0,
            accuracy: 100,
            finishedMs: null,
          };
        }
        if (includeBot) {
          next["bot-1"] = {
            id: "bot-1",
            name: `Бот (${BOT_SPEED_WPM[botDiff].label})`,
            isBot: true,
            progress: 0,
            wordIndex: 0,
            wpm: 0,
            accuracy: 98,
            finishedMs: null,
          };
        }
        return next;
      });
    },
    [nickname, botDiff, playerId]
  );

  const connectToRoom = useCallback(
    (rawCode: string, asHost = false) => {
      if (!isRealPlayerName(nickname)) {
        setNameError(true);
        toast.error("Сначала напиши своё имя");
        document.getElementById("duel-nick")?.focus();
        return;
      }
      const code = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(code)) {
        toast.error(`Код комнаты — ${ROOM_CODE_LENGTH} цифры, например 4821`);
        return;
      }
      if (!isSupabaseConfigured) {
        toast.error(
          "Онлайн-комнаты недоступны без ключей Supabase — играй против бота"
        );
        return;
      }

      connRef.current?.leave();
      setRoomCode(code);
      setSearchParams({ game: "race", room: code });

      isHostRef.current = asHost;
      setIsHost(asHost);
      setHostInfo(null);
      spectatingRef.current = false;
      setSpectating(false);

      const self: DuelPlayerState = {
        id: playerId,
        name: cleanPlayerName(nickname) || "Игрок",
        progress: 0,
        wordIndex: 0,
        wpm: 0,
        accuracy: 100,
        finishedMs: null,
      };

      setPlayers({ [self.id]: self });
      setInRoom(true);
      setPhase("lobby");

      const conn = joinDuelRoom(code, self, presenceMeta(nickname), {
        onStatus: (ok) => setConnected(ok),
        onPresence: (list) => {
          const host = list.find((p) => p.host);
          setHostInfo(host ? { id: host.id, name: host.name } : null);
          setPlayers((prev) => {
            const next: Record<string, DuelPlayerState> = {};
            // Наблюдатель (ведущий, который только смотрит) в гонке не участвует
            for (const p of list.filter((x) => !x.spectator)) {
              next[p.id] = prev[p.id] ? { ...prev[p.id], name: p.name } : p;
            }
            if (!spectatingRef.current && !next[self.id]) {
              next[self.id] = prev[self.id] ?? self;
            }
            return next;
          });
        },
        onStart: (config) => beginRound(config, false),
        onProgress: (remote) => {
          if (remote.id === playerId) return;
          setPlayers((prev) => ({ ...prev, [remote.id]: remote }));
        },
      });
      connRef.current = conn;
    },
    [nickname, beginRound, setSearchParams, playerId, presenceMeta]
  );

  // Автоподключение если открыли ссылку ?game=race&room=XXXXX
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (autoJoinedRef.current || !initialRoom || !isSupabaseConfigured || !autoJoinOk) return;
    autoJoinedRef.current = true;
    const id = window.setTimeout(() => connectToRoom(initialRoom), 0);
    return () => window.clearTimeout(id);
  }, [initialRoom, connectToRoom, autoJoinOk]);

  useEffect(() => {
    return () => {
      connRef.current?.leave();
      connRef.current = null;
    };
  }, []);

  // Обратный отсчёт 3 -> 2 -> 1 -> GO
  useEffect(() => {
    if (phase !== "countdown") return;
    const id = window.setTimeout(() => {
      if (countdown <= 1) {
        startTimeRef.current = performance.now();
        setCountdown(0);
        setPhase("playing");
        requestAnimationFrame(() => inputRef.current?.focus());
      } else {
        setCountdown((c) => c - 1);
      }
    }, 750);
    return () => window.clearTimeout(id);
  }, [phase, countdown]);

  // Симуляция бота в режиме «Против бота»
  useEffect(() => {
    if (phase !== "playing" || gameMode !== "bot" || words.length === 0) return;

    const totalChars = words.reduce((acc, w) => acc + w.length + 1, 0);
    const charsPerSec = (BOT_SPEED_WPM[botDiff].wpm * 5) / 60;

    const id = window.setInterval(() => {
      const elapsedSec = Math.max(
        0.2,
        (performance.now() - startTimeRef.current) / 1000
      );
      const botChars = Math.min(totalChars, elapsedSec * charsPerSec);
      const progress = Math.min(100, Math.round((botChars / totalChars) * 100));
      const botWordIdx = Math.min(
        words.length,
        Math.floor((progress / 100) * words.length)
      );
      const wpm = Math.round(botChars / 5 / (elapsedSec / 60));
      const finished = progress >= 100;

      setPlayers((prev) => {
        const current = prev["bot-1"];
        if (!current || current.finishedMs !== null) return prev;
        return {
          ...prev,
          "bot-1": {
            ...current,
            progress,
            wordIndex: botWordIdx,
            wpm,
            finishedMs: finished ? Math.round(elapsedSec * 1000) : null,
          },
        };
      });
    }, 180);

    return () => window.clearInterval(id);
  }, [phase, gameMode, botDiff, words]);

  // Запускает гонки ведущий. Если ведущий вышел, запускать может любой — комната не зависнет.
  const canControl = gameMode !== "friend" || !inRoom || isHost || hostInfo === null;

  const handleStartMatch = () => {
    if (gameMode === "friend" && inRoom && !canControl) return;
    const config: DuelRoundConfig = {
      packId,
      wordCount,
      seed: Math.floor(Math.random() * 1_000_000_000),
      startedAt: Date.now(),
    };
    if (gameMode === "friend" && connRef.current) {
      connRef.current.sendStart(config);
    } else {
      beginRound(config, true);
    }
  };

  const handleInputChange = (rawValue: string) => {
    if (phase !== "playing") return;
    const currentWord = words[wordIdx];
    if (!currentWord) return;

    const hasTrailingSpace = rawValue.endsWith(" ");
    const candidate = hasTrailingSpace ? rawValue.trimEnd() : rawValue;

    setTotalKeystrokes((k) => k + 1);

    const isLastWord = wordIdx === words.length - 1;
    const completed =
      candidate === currentWord && (hasTrailingSpace || isLastWord);

    if (completed) {
      soundSynth.playKeyClick();
      const nextCorrect = correctChars + currentWord.length + 1;
      const nextWordIdx = wordIdx + 1;
      const progress = Math.round((nextWordIdx / words.length) * 100);
      const elapsedMs = Math.max(
        300,
        performance.now() - startTimeRef.current
      );
      const wpm = Math.round(nextCorrect / 5 / (elapsedMs / 60000));
      const accuracy = Math.min(
        100,
        Math.round(
          (nextCorrect / Math.max(nextCorrect, totalKeystrokes + 1)) * 100
        )
      );
      const finishedMs =
        nextWordIdx >= words.length ? Math.round(elapsedMs) : null;

      setCorrectChars(nextCorrect);
      setWordIdx(nextWordIdx);
      setTyped("");
      setWrongInput(false);

      const selfUpdate: DuelPlayerState = {
        id: playerId,
        name: cleanPlayerName(nickname) || "Игрок",
        progress,
        wordIndex: nextWordIdx,
        wpm,
        accuracy,
        finishedMs,
      };
      setPlayers((prev) => ({ ...prev, [selfUpdate.id]: selfUpdate }));
      connRef.current?.sendProgress(selfUpdate);

      if (finishedMs !== null) {
        soundSynth.playSuccess();
        setPhase("finished");
      }
      return;
    }

    setTyped(rawValue);
    setWrongInput(!currentWord.startsWith(candidate));
  };

  const handleCopyInvite = async () => {
    const url = `${window.location.origin}/games?game=race&room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      toast.success("Ссылка на гонку скопирована");
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.info(`Код комнаты: ${roomCode}`);
    }
  };

  const sortedPlayers = useMemo(() => {
    return Object.values(players).sort((a, b) => {
      if (a.finishedMs !== null && b.finishedMs !== null) {
        return a.finishedMs - b.finishedMs;
      }
      if (a.finishedMs !== null) return -1;
      if (b.finishedMs !== null) return 1;
      return b.progress - a.progress;
    });
  }, [players]);

  const shownNames = useMemo(
    () => dedupePlayerNames(Object.values(players)),
    [players]
  );
  const stillRacing = Object.values(players).filter(
    (p) => !p.isBot && p.finishedMs === null
  ).length;

  // Наблюдатель сам не печатает, поэтому итоги ему открываются, когда финишировали все
  const racersList = Object.values(players);
  const spectatorDone =
    spectating &&
    phase === "playing" &&
    racersList.length > 0 &&
    racersList.every((p) => p.finishedMs !== null);

  const activePack = getWordPack(packId);
  const currentWord = words[wordIdx] ?? "";

  return (
    <div className="flex flex-col gap-4">
      {inRoom && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs">
            {connected ? (
              <Wifi className="h-3.5 w-3.5 text-success" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 text-warning" />
            )}
            <span className="text-text-secondary">Комната гонки:</span>
            <strong className="font-mono text-sm tracking-widest text-text-primary">
              {roomCode}
            </strong>
            {!connected && (
              <span className="text-warning" role="status">
                Подключаюсь… если долго — проверь интернет
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={leaveRoom}
            className="cursor-pointer rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-1 text-xs text-text-secondary hover:border-border-strong hover:text-text-primary"
          >
            Выйти из комнаты
          </button>
        </div>
      )}

      {/* ===== ЭКРАН 1: ЛОББИ ГОНКИ ===== */}
      {phase === "lobby" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-card p-4">
            {/* Режим */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Режим гонки
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGameMode("friend")}
                  className={cn(
                    "flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                    gameMode === "friend"
                      ? "border-accent bg-accent/10 text-text-primary"
                      : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Users className="h-4 w-4" />
                  С другом по коду
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (inRoom) leaveRoom();
                    setGameMode("bot");
                  }}
                  className={cn(
                    "flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                    gameMode === "bot"
                      ? "border-accent bg-accent/10 text-text-primary"
                      : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                  )}
                >
                  <Bot className="h-4 w-4" />
                  Против бота
                </button>
              </div>
            </div>

            {/* Никнейм */}
            <div>
              <label
                htmlFor="duel-nick"
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-text-muted"
              >
                Твоё имя
              </label>
              <input
                id="duel-nick"
                type="text"
                value={nickname}
                onChange={(e) => updateNick(e.target.value)}
                maxLength={PLAYER_NAME_MAX}
                aria-invalid={nameError}
                placeholder="Напиши, как тебя зовут"
                className={cn(
                  "h-9 w-full rounded-lg border bg-bg-elevated px-3 text-sm text-text-primary focus:outline-none",
                  nameError
                    ? "border-error focus:border-error"
                    : "border-border-subtle focus:border-border-strong"
                )}
              />
              {nameError && (
                <p className="mt-1 text-[11px] text-error">
                  Без имени друзья не узнают, кто ты в гонке.
                </p>
              )}
            </div>

            {inRoom && gameMode === "friend" && !canControl && (
              <p className="rounded-lg bg-bg-elevated px-3 py-2 text-xs text-text-secondary">
                Слова и их количество выбирает ведущий
                {hostInfo ? ` (${hostInfo.name})` : ""}. Ты просто жди старта.
              </p>
            )}

            {/* Набор слов */}
            <div
              className={cn(
                inRoom && gameMode === "friend" && !canControl && "pointer-events-none opacity-50"
              )}
              aria-disabled={inRoom && gameMode === "friend" && !canControl}
            >
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Набор слов для скоростной печати
              </div>
              <div className="grid grid-cols-2 gap-2">
                {WORD_PACKS.map((p) => {
                  const active = packId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPackId(p.id)}
                      className={cn(
                        "flex cursor-pointer flex-col gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors",
                        active
                          ? "border-accent bg-accent/10 text-text-primary"
                          : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{p.title}</span>
                        <span className="rounded bg-bg-card px-1 py-px font-mono text-[10px] text-text-muted">
                          {p.lang}
                        </span>
                      </div>
                      <span className="text-[11px] leading-snug text-text-muted">
                        {p.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Количество слов + сложность бота */}
            <div
              className={cn(
                "flex flex-wrap items-end justify-between gap-3",
                inRoom && gameMode === "friend" && !canControl && "pointer-events-none opacity-50"
              )}
            >
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Сколько слов
                </div>
                <div className="inline-flex gap-1 rounded-lg bg-bg-elevated p-0.5">
                  {WORD_COUNTS.map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setWordCount(cnt)}
                      className={cn(
                        "cursor-pointer rounded-md px-3 py-1 font-mono text-xs font-semibold transition-colors",
                        wordCount === cnt
                          ? "bg-bg-card text-text-primary shadow-card"
                          : "text-text-secondary hover:text-text-primary"
                      )}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              {gameMode === "bot" && (
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                    Уровень бота
                  </div>
                  <div className="inline-flex gap-1 rounded-lg bg-bg-elevated p-0.5">
                    {(Object.keys(BOT_SPEED_WPM) as BotDifficulty[]).map(
                      (lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setBotDiff(lvl)}
                          className={cn(
                            "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                            botDiff === lvl
                              ? "bg-bg-card font-semibold text-text-primary shadow-card"
                              : "text-text-secondary hover:text-text-primary"
                          )}
                        >
                          {BOT_SPEED_WPM[lvl].label}
                        </button>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Правая колонка */}
          <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-card p-4">
            {gameMode === "bot" ? (
              <>
                <div className="text-sm font-semibold text-text-primary">
                  Готов к скоростному заезду?
                </div>
                <p className="text-xs leading-relaxed text-text-secondary">
                  Все участники печатают{" "}
                  <strong className="text-text-primary">
                    один и тот же список слов
                  </strong>{" "}
                  на скорость. Набор <strong>{activePack.title}</strong> (
                  {activePack.lang}), <strong>{wordCount}</strong> слов. После
                  каждого слова нажимай{" "}
                  <kbd className="rounded border border-border-subtle bg-bg-elevated px-1 font-mono text-[11px]">
                    Пробел
                  </kbd>
                  .
                </p>
                <button
                  type="button"
                  onClick={handleStartMatch}
                  className="mt-auto inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4" />
                  Начать гонку с ботом
                </button>
              </>
            ) : !inRoom ? (
              <>
                <div className="text-sm font-semibold text-text-primary">
                  Гонка с другом по сети
                </div>
                <p className="text-xs leading-relaxed text-text-secondary">
                  Ведущий создаёт комнату и говорит всем 4 цифры. Остальные пишут
                  своё имя, вводят код и ждут. Все печатают одни и те же слова и
                  видят скорость друг друга вживую.
                </p>

                <button
                  type="button"
                  onClick={() => connectToRoom(generateRoomCode(), true)}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <Users className="h-4 w-4" />
                  Создать комнату (я ведущий)
                </button>

                <div className="my-1 flex items-center gap-2 text-[11px] text-text-faint">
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
                      if (e.key === "Enter") connectToRoom(joinInput);
                    }}
                    placeholder="1234"
                    className="h-11 flex-1 rounded-lg border border-border-subtle bg-bg-elevated px-3 text-center font-mono text-xl font-bold tracking-[0.4em] text-text-primary focus:border-border-strong focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => connectToRoom(joinInput)}
                    className="cursor-pointer rounded-lg border border-border-strong bg-bg-elevated px-3.5 text-xs font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    Войти
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-text-primary">
                    Комната готова
                  </span>
                  <span className="font-mono text-xs text-text-muted">
                    {sortedPlayers.length} игр.
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2">
                  <span
                    className="font-mono text-4xl font-bold tracking-[0.25em] text-text-primary"
                    data-testid="room-code"
                  >
                    {roomCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-bg-card px-2.5 py-1 text-xs font-medium text-text-primary hover:bg-surface-hover"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedLink ? "Скопировано" : "Ссылка"}
                  </button>
                </div>

                <p className="text-[11px] leading-snug text-text-muted">
                  Остальным: открыть «Игры» → «Гонка печати», написать имя и ввести эти 4
                  цифры.
                  {["localhost", "127.0.0.1"].includes(window.location.hostname) &&
                    " Внимание: сейчас сайт открыт по адресу localhost — на других компьютерах он не откроется."}
                </p>

                {isHost && (
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs text-text-secondary">
                    <input
                      type="checkbox"
                      checked={spectating}
                      onChange={(e) => toggleSpectating(e.target.checked)}
                      className="h-4 w-4 cursor-pointer accent-[var(--bl-accent)]"
                    />
                    <Eye className="h-3.5 w-3.5" />
                    Я веду урок и сам не печатаю, только смотрю
                  </label>
                )}

                <ul className="flex flex-col gap-1.5" data-testid="lobby-players">
                  {sortedPlayers.length === 0 && (
                    <li className="rounded-lg border border-dashed border-border-subtle px-3 py-2 text-xs text-text-muted">
                      Пока никого нет. Ждём детей…
                    </li>
                  )}
                  {sortedPlayers.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium text-text-primary">
                        {shownNames[p.id] ?? p.name}
                        {hostInfo?.id === p.id && (
                          <span className="ml-1.5 text-[11px] font-normal text-text-muted">
                            ведущий
                          </span>
                        )}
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

                {canControl ? (
                  <button
                    type="button"
                    onClick={handleStartMatch}
                    disabled={sortedPlayers.length === 0}
                    className="mt-auto inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Play className="h-4 w-4" />
                    Начать гонку для всех ({sortedPlayers.length})
                  </button>
                ) : (
                  <div
                    role="status"
                    className="mt-auto rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2.5 text-center text-xs text-text-secondary"
                  >
                    Ждём, пока {hostInfo?.name ?? "ведущий"} начнёт гонку…
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ===== ЭКРАН 2 и 3: ГОНКА / ОТСЧЁТ / ИТОГИ ===== */}
      {phase !== "lobby" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-card p-4">
            {sortedPlayers.map((p, idx) => {
              const isSelf = p.id === playerId;
              const finished = p.finishedMs !== null;
              return (
                <div key={p.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-text-primary">
                      {finished && idx === 0 && (
                        <Trophy className="h-3.5 w-3.5 text-warning" />
                      )}
                      {shownNames[p.id] ?? p.name}
                      {isSelf && (
                        <span className="text-[11px] font-normal text-text-muted">
                          (ты)
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[11.5px] text-text-secondary tabular-nums">
                      {p.wpm} WPM · {p.wordIndex}/{words.length}
                      {finished ? ` · ${formatFinishMs(p.finishedMs!)}` : ""}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-elevated">
                    <div
                      style={{ width: `${p.progress}%` }}
                      className={cn(
                        "h-full rounded-full transition-all duration-150",
                        finished
                          ? "bg-success"
                          : isSelf
                            ? "bg-accent"
                            : "bg-text-muted"
                      )}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {phase === "countdown" && (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-border-subtle bg-bg-card">
              <span className="font-mono text-6xl font-bold text-text-primary">
                {countdown > 0 ? countdown : "СТАРТ!"}
              </span>
              <span className="mt-2 text-xs text-text-muted">
                Набор: {activePack.title} · раскладка {activePack.lang}
              </span>
            </div>
          )}

          {phase === "playing" && spectating && !spectatorDone && (
            <div
              role="status"
              className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-bg-card p-6 text-sm text-text-secondary"
            >
              <Eye className="h-4 w-4" />
              Ты смотришь гонку. Итоги появятся, когда все закончат.
            </div>
          )}

          {phase === "playing" && !spectating && (
            <div className="flex flex-col items-center gap-4 rounded-xl border border-border-subtle bg-bg-card p-6">
              <div className="flex max-w-[740px] flex-wrap items-center justify-center gap-x-3 gap-y-2 text-center font-mono text-xl sm:text-2xl">
                {words.map((word, idx) => {
                  const done = idx < wordIdx;
                  const current = idx === wordIdx;
                  if (done) {
                    return (
                      <span
                        key={`${word}-${idx}`}
                        className="text-success/75"
                      >
                        {word}
                      </span>
                    );
                  }
                  if (!current) {
                    return (
                      <span
                        key={`${word}-${idx}`}
                        className="text-text-faint"
                      >
                        {word}
                      </span>
                    );
                  }
                  return (
                    <span
                      key={`${word}-${idx}`}
                      className="rounded-lg bg-bg-elevated px-2.5 py-0.5 ring-1 ring-border-strong"
                    >
                      {word.split("").map((ch, cIdx) => {
                        const typedCh = typed[cIdx];
                        const status =
                          typedCh === undefined
                            ? "pending"
                            : typedCh === ch
                              ? "ok"
                              : "err";
                        return (
                          <span
                            key={cIdx}
                            className={cn(
                              status === "ok" && "font-bold text-success",
                              status === "err" && "text-error underline",
                              status === "pending" && "text-text-primary"
                            )}
                          >
                            {ch}
                          </span>
                        );
                      })}
                    </span>
                  );
                })}
              </div>

              <input
                ref={inputRef}
                type="text"
                autoFocus
                spellCheck={false}
                autoComplete="off"
                value={typed}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={`Напечатай «${currentWord}» и Пробел`}
                aria-label="Поле ввода слова"
                className={cn(
                  "h-12 w-full max-w-[420px] rounded-xl border bg-bg-elevated px-4 text-center font-mono text-lg font-semibold text-text-primary focus:outline-none",
                  wrongInput
                    ? "border-error focus:border-error"
                    : "border-border-strong focus:border-accent"
                )}
              />
            </div>
          )}

          {(phase === "finished" || spectatorDone) && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-success/40 bg-success/[0.06] p-6 text-center">
              <Flag className="h-7 w-7 text-success" />
              <h2 className="text-lg font-bold text-text-primary">
                Финиш!{" "}
                {sortedPlayers[0]?.id === playerId
                  ? "Ты победил!"
                  : `Победил: ${shownNames[sortedPlayers[0]?.id ?? ""] ?? sortedPlayers[0]?.name}`}
              </h2>
              {stillRacing > 0 && (
                <p className="text-xs text-text-secondary" role="status">
                  Ещё печатают: {stillRacing}. Результаты обновляются сами.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {canControl ? (
                  <button
                    type="button"
                    onClick={handleStartMatch}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {gameMode === "friend" && inRoom ? "Новая гонка для всех" : "Реванш"}
                  </button>
                ) : (
                  <span className="text-xs text-text-secondary" role="status">
                    Новую гонку запустит {hostInfo?.name ?? "ведущий"}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPhase("lobby")}
                  className="cursor-pointer rounded-lg border border-border-subtle bg-bg-card px-4 py-2 text-xs font-medium text-text-primary hover:bg-surface-hover"
                >
                  В лобби
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
