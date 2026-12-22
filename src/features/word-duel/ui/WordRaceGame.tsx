import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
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
import {
  createFreeRoomCode,
  findRoom,
  isSupabaseConfigured,
} from "@/shared/api";
import { ConnectionHelp } from "@/shared/ui";
import {
  cleanPlayerName,
  cn,
  dedupePlayerNames,
  isRealPlayerName,
  PLAYER_NAME_MAX,
  readSharedNick,
  soundSynth,
  writeSharedNick,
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
  type WordPackId,
} from "../model/wordPacks";
import {
  Avatar,
  PackPicker,
  PlayerChip,
  Segmented,
  StepTitle,
} from "./LobbyParts";

const WORD_COUNTS = [10, 15, 25] as const;

type GameMode = "friend" | "bot";
type BotDifficulty = "calm" | "fast" | "pro";

const BOT_SPEED_WPM: Record<BotDifficulty, { label: string; wpm: number }> = {
  calm: { label: "Спокойный", wpm: 24 },
  fast: { label: "Быстрый", wpm: 42 },
  pro: { label: "Чемпион", wpm: 62 },
};

/** Сохранённое имя (общее с «Цепочкой слов»). «Игрок» и пустое имя не считаются. */
function readNick(): string {
  const saved = readSharedNick();
  return saved ? cleanPlayerName(saved) : "";
}

function saveNick(name: string) {
  writeSharedNick(name);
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
  // Проверка кода: пока идёт, кнопка «Войти» занята; если комнаты нет — пишем причину под полем
  const [checking, setChecking] = useState(false);
  const [joinError, setJoinError] = useState("");
  // Если имя уже сохранено, по ссылке входим сразу; иначе ребёнок сначала пишет имя
  const [autoJoinOk] = useState(() => readNick() !== "");
  const [gameMode, setGameMode] = useState<GameMode>(
    initialRoom ? "friend" : isSupabaseConfigured ? "friend" : "bot",
  );
  const [packId, setPackId] = useState<WordPackId>("words");
  const [wordCount, setWordCount] = useState<number>(15);
  const [botDiff, setBotDiff] = useState<BotDifficulty>("calm");

  // Состояние комнаты
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [joinInput, setJoinInput] = useState(initialRoom);
  const [inRoom, setInRoom] = useState(false);
  const [connected, setConnected] = useState(false);
  const [connReason, setConnReason] = useState<string | undefined>();
  const [copiedLink, setCopiedLink] = useState(false);
  // Ведущий — тот, кто создал комнату: только он запускает гонки
  const [isHost, setIsHost] = useState(false);
  const [hostInfo, setHostInfo] = useState<{ id: string; name: string } | null>(
    null,
  );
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
  // Слова, пропущенные с ошибкой (Пробел на неверном слове) — подчёркиваем красным, как на Monkeytype
  const [missedWords, setMissedWords] = useState<number[]>([]);
  const [inputFocused, setInputFocused] = useState(true);
  const raceTextRef = useRef<HTMLDivElement | null>(null);

  const presenceMeta = useCallback(
    (name: string): DuelPresenceMeta => ({
      name: cleanPlayerName(name) || "Игрок",
      host: isHostRef.current,
      spectator: spectatingRef.current,
    }),
    [],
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
        config.seed,
      );
      setPackId(config.packId);
      setWordCount(config.wordCount);
      setWords(roundWords);
      setWordIdx(0);
      setMissedWords([]);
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
    [nickname, botDiff, playerId],
  );

  /** Проверяет имя, код и связь. Возвращает чистый код или null (с подсказкой ребёнку). */
  const validateJoin = useCallback(
    (rawCode: string): string | null => {
      if (!isRealPlayerName(nickname)) {
        setNameError(true);
        toast.error("Сначала напиши своё имя");
        document.getElementById("duel-nick")?.focus();
        return null;
      }
      const code = normalizeRoomCode(rawCode);
      if (!isValidRoomCode(code)) {
        setJoinError(`Код — ${ROOM_CODE_LENGTH} цифры, например 4821`);
        return null;
      }
      if (!isSupabaseConfigured) {
        toast.error(
          "Онлайн-комнаты недоступны без ключей Supabase — играй против бота",
        );
        return null;
      }
      return code;
    },
    [nickname],
  );

  const openRoom = useCallback(
    (code: string, asHost = false) => {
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
        onStatus: (ok, reason) => {
          setConnected(ok);
          setConnReason(ok ? undefined : reason);
        },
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
    [nickname, beginRound, setSearchParams, playerId, presenceMeta],
  );

  /**
   * Вход по коду: сначала проверяем, что комната есть.
   * Если код от «Цепочки слов» — открываем её; если такой комнаты нет — говорим об этом.
   */
  const connectToRoom = useCallback(
    async (rawCode: string) => {
      const code = validateJoin(rawCode);
      if (!code) return;
      setJoinError("");
      setChecking(true);
      const lookup = await findRoom(code);
      setChecking(false);
      if (lookup.checked && lookup.kind === null) {
        setJoinError(`Комнаты ${code} нет. Проверь цифры у ведущего.`);
        return;
      }
      if (lookup.kind === "chain") {
        toast.info("Это комната «Цепочки слов» — открываю её");
        setSearchParams({ game: "chain", room: code });
        return;
      }
      openRoom(code);
    },
    [validateJoin, openRoom, setSearchParams],
  );

  const createRoom = useCallback(async () => {
    if (!validateJoin(generateRoomCode())) return;
    setJoinError("");
    setChecking(true);
    const code = await createFreeRoomCode(generateRoomCode);
    setChecking(false);
    openRoom(code, true);
  }, [validateJoin, openRoom]);

  // Автоподключение если открыли ссылку ?game=race&room=XXXXX
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (
      autoJoinedRef.current ||
      !initialRoom ||
      !isSupabaseConfigured ||
      !autoJoinOk
    )
      return;
    autoJoinedRef.current = true;
    const id = window.setTimeout(() => void connectToRoom(initialRoom), 0);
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
        (performance.now() - startTimeRef.current) / 1000,
      );
      const botChars = Math.min(totalChars, elapsedSec * charsPerSec);
      const progress = Math.min(100, Math.round((botChars / totalChars) * 100));
      const botWordIdx = Math.min(
        words.length,
        Math.floor((progress / 100) * words.length),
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
  const canControl =
    gameMode !== "friend" || !inRoom || isHost || hostInfo === null;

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
    const isCorrect = candidate === currentWord;
    // Пробел после слова всегда ведёт дальше: с ошибкой слово пропускается без очков.
    const completed =
      (isCorrect && (hasTrailingSpace || isLastWord)) ||
      (hasTrailingSpace && candidate.length > 0);

    if (completed) {
      if (isCorrect) soundSynth.playKeyClick();
      const nextCorrect = isCorrect
        ? correctChars + currentWord.length + 1
        : correctChars;
      const nextWordIdx = wordIdx + 1;
      const progress = Math.round((nextWordIdx / words.length) * 100);
      const elapsedMs = Math.max(300, performance.now() - startTimeRef.current);
      const wpm = Math.round(nextCorrect / 5 / (elapsedMs / 60000));
      const accuracy = Math.min(
        100,
        Math.round(
          (nextCorrect / Math.max(nextCorrect, totalKeystrokes + 1)) * 100,
        ),
      );
      const finishedMs =
        nextWordIdx >= words.length ? Math.round(elapsedMs) : null;

      setCorrectChars(nextCorrect);
      if (!isCorrect) setMissedWords((prev) => [...prev, wordIdx]);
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
    [players],
  );
  const stillRacing = Object.values(players).filter(
    (p) => !p.isBot && p.finishedMs === null,
  ).length;

  // Наблюдатель сам не печатает, поэтому итоги ему открываются, когда финишировали все
  const racersList = Object.values(players);
  const spectatorDone =
    spectating &&
    phase === "playing" &&
    racersList.length > 0 &&
    racersList.every((p) => p.finishedMs !== null);

  const activePack = getWordPack(packId);

  // Прокрутка текста: строка с текущим словом держится второй сверху
  useLayoutEffect(() => {
    const box = raceTextRef.current;
    if (!box) return;
    const caret = box.querySelector<HTMLElement>("[data-race-caret]");
    const line = parseFloat(getComputedStyle(box).lineHeight) || 0;
    const shift =
      caret && line > 0 ? Math.max(0, Math.floor(caret.offsetTop / line) - 1) * line : 0;
    box.style.transform = `translateY(-${shift}px)`;
  }, [wordIdx, words, phase]);

  const nameBlock = (
    <div className="flex flex-col gap-2.5">
      <StepTitle n={1}>
        <label htmlFor="duel-nick">Как тебя зовут?</label>
      </StepTitle>
      <input
        id="duel-nick"
        type="text"
        value={nickname}
        onChange={(e) => updateNick(e.target.value)}
        maxLength={PLAYER_NAME_MAX}
        aria-invalid={nameError}
        autoComplete="off"
        placeholder="Напиши своё имя"
        className={cn(
          "h-12 w-full rounded-xl border-2 bg-bg-elevated px-4 text-lg font-semibold text-text-primary placeholder:font-normal placeholder:text-text-faint focus:outline-none",
          nameError
            ? "border-error"
            : "border-border-subtle focus:border-accent",
        )}
      />
      {nameError && (
        <p className="text-xs text-error">
          Без имени друзья не узнают, кто ты в гонке.
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {inRoom && phase !== "lobby" && (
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
                Нет связи с сервером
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
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
          <header className="text-center">
            <h2 className="text-3xl font-bold text-text-primary">
              Гонка печати
            </h2>
            <p className="mt-1.5 text-base text-text-secondary">
              Все печатают одни и те же слова. Кто закончил первым, тот победил.
            </p>
          </header>

          {!inRoom && (
            <Segmented
              label="С кем играем"
              value={gameMode}
              onChange={(m) => setGameMode(m)}
              options={[
                {
                  value: "friend",
                  label: (
                    <>
                      <Users className="h-4 w-4" /> С друзьями
                    </>
                  ),
                },
                {
                  value: "bot",
                  label: (
                    <>
                      <Bot className="h-4 w-4" /> Против бота
                    </>
                  ),
                },
              ]}
            />
          )}

          {gameMode === "bot" && !inRoom && (
            <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-card">
              {nameBlock}
              <div className="flex flex-col gap-2.5">
                <StepTitle n={2}>Какие слова печатаем</StepTitle>
                <PackPicker value={packId} onChange={setPackId} />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-text-secondary">
                    Сколько слов
                  </span>
                  <Segmented
                    label="Сколько слов"
                    value={String(wordCount)}
                    onChange={(v) => setWordCount(Number(v))}
                    options={WORD_COUNTS.map((c) => ({
                      value: String(c),
                      label: c,
                    }))}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-text-secondary">
                    Какой бот
                  </span>
                  <Segmented
                    label="Уровень бота"
                    value={botDiff}
                    onChange={(v) => setBotDiff(v)}
                    options={(
                      Object.keys(BOT_SPEED_WPM) as BotDifficulty[]
                    ).map((l) => ({
                      value: l,
                      label: BOT_SPEED_WPM[l].label,
                    }))}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleStartMatch}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-base font-bold text-white transition-colors hover:bg-accent-hover"
              >
                <Play className="h-5 w-5" />
                Начать гонку с ботом
              </button>
            </section>
          )}

          {gameMode === "friend" && !inRoom && (
            <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-card">
              {nameBlock}

              <div className="flex flex-col gap-2.5">
                <StepTitle n={2}>Введи 4 цифры от ведущего</StepTitle>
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
                      if (e.key === "Enter") void connectToRoom(joinInput);
                    }}
                    placeholder="0000"
                    className="h-14 min-w-0 flex-1 rounded-xl border-2 border-border-subtle bg-bg-elevated px-3 text-center font-mono text-3xl font-bold tracking-[0.35em] text-text-primary placeholder:text-text-faint focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void connectToRoom(joinInput)}
                    disabled={joinInput.length < ROOM_CODE_LENGTH || checking}
                    className="h-14 cursor-pointer rounded-xl bg-accent px-6 text-base font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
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
                или
                <span className="h-px flex-1 bg-border-subtle" />
              </div>

              <button
                type="button"
                onClick={() => void createRoom()}
                disabled={checking}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-bg-elevated px-4 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-hover"
              >
                <Users className="h-4 w-4" />Я веду урок: создать комнату
              </button>
            </section>
          )}

          {gameMode === "friend" && inRoom && (
            <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-card">
              <div className="flex flex-col items-center gap-2 text-center">
                <span className="text-xs font-semibold tracking-wider text-text-muted uppercase">
                  Код комнаты
                </span>
                <div
                  className="font-mono text-6xl font-bold tracking-[0.2em] text-text-primary sm:text-7xl"
                  data-testid="room-code"
                >
                  {roomCode}
                </div>
                <p className="max-w-md text-base text-text-secondary">
                  {isHost
                    ? "Назови эти цифры детям. Они открывают «Игры» → «Гонка печати», пишут имя, вводят код и жмут «Войти»."
                    : "Ты в комнате. Подожди, пока ведущий начнёт гонку."}
                </p>
                {isHost &&
                  ["localhost", "127.0.0.1"].includes(
                    window.location.hostname,
                  ) && (
                    <p className="max-w-md rounded-lg bg-warning/15 px-3 py-2 text-xs text-warning">
                      Сайт открыт по адресу localhost: на других компьютерах он
                      не откроется. Открой боевой адрес сайта.
                    </p>
                  )}
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedLink ? "Ссылка скопирована" : "Скопировать ссылку"}
                  </button>
                  <button
                    type="button"
                    onClick={leaveRoom}
                    className="cursor-pointer rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                  >
                    Выйти из комнаты
                  </button>
                </div>
              </div>

              {!connected && (
                <ConnectionHelp
                  reason={connReason}
                  onRetry={() => openRoom(roomCode, isHost)}
                />
              )}

              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-text-primary">
                    Участники: {sortedPlayers.length}
                  </span>
                  {connected && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-success">
                      <Wifi className="h-3.5 w-3.5" /> на связи
                    </span>
                  )}
                </div>
                <ul
                  className="grid gap-2 sm:grid-cols-2"
                  data-testid="lobby-players"
                >
                  {sortedPlayers.length === 0 && (
                    <li className="rounded-xl border border-dashed border-border-subtle px-3 py-3 text-sm text-text-muted sm:col-span-2">
                      Пока никого нет. Ждём детей…
                    </li>
                  )}
                  {sortedPlayers.map((p) => (
                    <PlayerChip
                      key={p.id}
                      name={shownNames[p.id] ?? p.name}
                      you={p.id === playerId}
                      host={hostInfo?.id === p.id}
                    />
                  ))}
                </ul>
                {isHost && spectating && (
                  <p className="text-xs text-text-muted">
                    Ты ведёшь урок и сам не печатаешь, поэтому тебя нет в
                    списке.
                  </p>
                )}
              </div>

              {canControl ? (
                <>
                  <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
                    <span className="text-sm font-semibold text-text-primary">
                      Настройки гонки
                    </span>
                    <PackPicker value={packId} onChange={setPackId} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-text-secondary">
                          Слов:
                        </span>
                        <Segmented
                          label="Сколько слов"
                          value={String(wordCount)}
                          onChange={(v) => setWordCount(Number(v))}
                          options={WORD_COUNTS.map((c) => ({
                            value: String(c),
                            label: c,
                          }))}
                        />
                      </div>
                      {isHost && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-text-secondary">
                          <input
                            type="checkbox"
                            checked={spectating}
                            onChange={(e) => toggleSpectating(e.target.checked)}
                            className="h-4 w-4 cursor-pointer accent-[var(--bl-accent)]"
                          />
                          <Eye className="h-3.5 w-3.5" />Я только смотрю, не
                          печатаю
                        </label>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartMatch}
                    disabled={sortedPlayers.length === 0}
                    className="inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-4 text-lg font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Play className="h-5 w-5" />
                    Начать гонку для всех ({sortedPlayers.length})
                  </button>
                </>
              ) : (
                <div
                  role="status"
                  className="flex items-center justify-center gap-3 rounded-xl border border-border-subtle bg-bg-elevated px-4 py-4 text-sm text-text-secondary"
                >
                  {hostInfo && <Avatar name={hostInfo.name} />}
                  <span>
                    Ждём, пока{" "}
                    <strong className="text-text-primary">
                      {hostInfo?.name ?? "ведущий"}
                    </strong>{" "}
                    начнёт гонку. Слова он выберет сам.
                  </span>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* ===== ЭКРАН 2 и 3: ГОНКА / ОТСЧЁТ / ИТОГИ ===== */}
      {phase !== "lobby" && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-card p-5">
            {sortedPlayers.map((p, idx) => {
              const isSelf = p.id === playerId;
              const finished = p.finishedMs !== null;
              return (
                <div key={p.id} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3 text-base">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-lg font-bold text-text-primary">
                      {finished && idx === 0 && (
                        <Trophy className="h-5 w-5 text-warning" />
                      )}
                      {shownNames[p.id] ?? p.name}
                      {isSelf && (
                        <span className="text-sm font-normal text-text-muted">
                          (ты)
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-sm text-text-secondary tabular-nums">
                      <strong className="text-base text-text-primary">
                        {p.wordIndex} из {words.length}
                      </strong>{" "}
                      слов · {p.wpm} сл/мин
                      {finished ? ` · ${formatFinishMs(p.finishedMs!)}` : ""}
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-bg-elevated">
                    <div
                      style={{ width: `${p.progress}%` }}
                      className={cn(
                        "h-full rounded-full transition-all duration-150",
                        finished
                          ? "bg-success"
                          : isSelf
                            ? "bg-accent"
                            : "bg-text-muted",
                      )}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {phase === "countdown" && (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-border-subtle bg-bg-card">
              <span className="font-mono text-8xl font-bold text-text-primary">
                {countdown > 0 ? countdown : "СТАРТ!"}
              </span>
              <span className="mt-3 text-base text-text-secondary">
                Набор: {activePack.title} · раскладка {activePack.lang}
              </span>
            </div>
          )}

          {phase === "playing" && spectating && !spectatorDone && (
            <div
              role="status"
              className="flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-bg-card p-6 text-base text-text-secondary"
            >
              <Eye className="h-5 w-5" />
              Ты смотришь гонку. Итоги появятся, когда все закончат.
            </div>
          )}

          {phase === "playing" && !spectating && (
            <div className="relative flex flex-col items-center gap-5 rounded-xl border border-border-subtle bg-bg-card p-6 sm:p-8">
              <p className="text-base font-semibold text-text-secondary">
                Печатай текст и жми Пробел после каждого слова
              </p>

              {/* Текст как на Monkeytype: крупный, сплошной, видно 3 строки, курсор — черта */}
              <div
                className="relative h-[4.8em] w-full max-w-[860px] cursor-text overflow-hidden font-mono text-[28px] leading-[1.6] select-none sm:text-[32px]"
                onClick={() => inputRef.current?.focus()}
              >
                <div ref={raceTextRef} className="relative transition-transform duration-150">
                  {words.map((word, idx) => {
                    const key = `${word}-${idx}`;
                    const space = idx < words.length - 1 ? " " : "";
                    if (idx < wordIdx) {
                      const missed = missedWords.includes(idx);
                      return (
                        <span key={key}>
                          <span
                            className={cn(
                              "whitespace-nowrap",
                              missed
                                ? "text-error underline decoration-error decoration-2 underline-offset-[6px]"
                                : "text-text-primary"
                            )}
                          >
                            {word}
                          </span>
                          {space}
                        </span>
                      );
                    }
                    if (idx > wordIdx) {
                      return (
                        <span key={key}>
                          <span className="whitespace-nowrap text-text-faint">{word}</span>
                          {space}
                        </span>
                      );
                    }
                    // Текущее слово: буквы по одной, лишние набранные — красным
                    const chars = [...word];
                    const extra = typed.length > word.length ? typed.slice(word.length) : "";
                    const caretAt = Math.min(typed.length, word.length + extra.length);
                    const caret = (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute -left-[2px] top-[12%] h-[76%] w-[3px] animate-pulse rounded-full",
                          wrongInput ? "bg-error" : "bg-accent"
                        )}
                      />
                    );
                    return (
                      <span key={key}>
                        <span data-race-caret="" className="relative whitespace-nowrap">
                          {chars.map((ch, cIdx) => {
                            const typedCh = typed[cIdx];
                            return (
                              <span
                                key={cIdx}
                                className={cn(
                                  "relative",
                                  typedCh === undefined
                                    ? "text-text-faint"
                                    : typedCh === ch
                                      ? "text-text-primary"
                                      : "text-error"
                                )}
                              >
                                {cIdx === caretAt && caret}
                                {ch}
                              </span>
                            );
                          })}
                          {[...extra].map((ch, eIdx) => (
                            <span key={`x${eIdx}`} className="relative text-error/70">
                              {word.length + eIdx === caretAt && caret}
                              {ch}
                            </span>
                          ))}
                          {caretAt >= word.length + extra.length && (
                            <span className="relative inline-block w-0">{caret}</span>
                          )}
                        </span>
                        {space}
                      </span>
                    );
                  })}
                </div>

                {!inputFocused && (
                  <div className="absolute inset-0 flex items-center justify-center bg-bg-card/80 font-sans text-lg font-semibold text-text-primary backdrop-blur-[2px]">
                    Нажми сюда, чтобы печатать
                  </div>
                )}
              </div>

              {/* Поле ввода спрятано: печатаешь прямо «в текст», как на Monkeytype */}
              <input
                ref={inputRef}
                type="text"
                autoFocus
                spellCheck={false}
                autoComplete="off"
                autoCapitalize="off"
                value={typed}
                onChange={(e) => handleInputChange(e.target.value)}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
                aria-label="Поле ввода слова"
                className="pointer-events-none absolute h-px w-px opacity-0"
              />
            </div>
          )}

          {(phase === "finished" || spectatorDone) && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-success/40 bg-success/[0.06] p-6 text-center">
              <Flag className="h-9 w-9 text-success" />
              <h2 className="text-2xl font-bold text-text-primary">
                Финиш!{" "}
                {sortedPlayers[0]?.id === playerId
                  ? "Ты победил!"
                  : `Победил: ${shownNames[sortedPlayers[0]?.id ?? ""] ?? sortedPlayers[0]?.name}`}
              </h2>
              {stillRacing > 0 && (
                <p className="text-base text-text-secondary" role="status">
                  Ещё печатают: {stillRacing}. Результаты обновляются сами.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {canControl ? (
                  <button
                    type="button"
                    onClick={handleStartMatch}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-base font-bold text-white hover:bg-accent-hover"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {gameMode === "friend" && inRoom
                      ? "Новая гонка для всех"
                      : "Реванш"}
                  </button>
                ) : (
                  <span className="text-base text-text-secondary" role="status">
                    Новую гонку запустит {hostInfo?.name ?? "ведущий"}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setPhase("lobby")}
                  className="cursor-pointer rounded-lg border border-border-subtle bg-bg-card px-5 py-2.5 text-base font-medium text-text-primary hover:bg-surface-hover"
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
