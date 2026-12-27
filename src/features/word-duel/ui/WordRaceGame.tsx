import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  Check,
  Copy,
  Eye,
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
  type Banned,
  createFreeRoomCode,
  findRoom,
  isSupabaseConfigured,
} from "@/shared/api";
import { useSessionStore } from "@/entities/session";
import { ConnectionHelp } from "@/shared/ui";
import {
  bigParty,
  cleanPlayerName,
  cn,
  dedupePlayerNames,
  forgetSeat,
  isRealPlayerName,
  PLAYER_NAME_MAX,
  activeProfile,
  playerIdOfTab,
  isReload,
  readOpenGame,
  readSeat,
  readSharedNick,
  soundSynth,
  writeSeat,
  writeSharedNick,
  useCalmSpace,
  useOpenGame,
  useTypeAnywhere,
} from "@/shared/lib";
import {
  type DuelPhase,
  type DuelPlayerState,
  type DuelPresenceMeta,
  type DuelRoomConnection,
  type DuelRoundConfig,
  joinDuelRoom,
} from "../model/duelClient";
import { racesForStandings, toResults, useRaceHistory } from "../model/raceHistory";
import {
  LEADER_GRACE_MS,
  pickLeader,
  readOwnedRoom,
  shortNameList,
  stillRacing,
  writeOwnedRoom,
} from "../model/raceRoom";
import {
  assignTeams,
  leadingTeam,
  shuffleTeams,
  TEAM_BG,
  TEAM_NAMES,
  type TeamMap,
  teamScores,
} from "../model/teams";
import { typingProblem } from "../model/typingProblem";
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
import { BannedList, KickButton, KickPanel } from "./KickControls";
import { Podium } from "./Podium";
import { RaceHistory } from "./RaceHistory";
import { RaceScore, RaceTop, RaceTopHint } from "./RaceStandings";
import { TeamPicker, TeamRope } from "./TeamParts";

const WORD_COUNTS = [10, 15, 25] as const;
/** Сколько ждём чужого финиша, прежде чем засчитать первое место. */
const JUDGE_MS = 2500;

type GameMode = "friend" | "bot";
type BotDifficulty = "calm" | "fast" | "pro";

const BOT_SPEED_WPM: Record<BotDifficulty, { label: string; wpm: number }> = {
  calm: { label: "Спокойный", wpm: 24 },
  fast: { label: "Быстрый", wpm: 42 },
  pro: { label: "Чемпион", wpm: 62 },
};

/** Одна цифра обратного отсчёта. */
const COUNT_MS = 750;

/** Что запоминаем о гонке, чтобы F5 из неё не выкинул. */
interface KeptRace {
  myId: string;
  mode: GameMode;
  botDiff: BotDifficulty;
  config: DuelRoundConfig;
  phase: DuelPhase;
  countdown: number;
  elapsedMs: number;
  players: Record<string, DuelPlayerState>;
  racers: string[];
  wordIdx: number;
  typed: string;
  totalKeystrokes: number;
  correctChars: number;
  /** Гонка, за которую команду уже наградили. */
  awarded: number;
}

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

  const [playerId] = useState<string>(playerIdOfTab);
  const connRef = useRef<DuelRoomConnection | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number>(0);

  const [nickname, setNickname] = useState(readNick);
  const [nameError, setNameError] = useState(false);
  // Проверка кода: пока идёт, кнопка «Войти» занята; если комнаты нет — пишем причину под полем
  const [checking, setChecking] = useState(false);
  const [joinError, setJoinError] = useState("");
  // Входим сразу только по ссылке, с которой открыли игру, и если имя уже сохранено (иначе
  // ребёнок сначала пишет имя). Код, который появился в адресе после «Создать» или «Войти»,
  // не ссылка: повторное подключение к своей же комнате обрывало связь.
  const [linkRoom] = useState(() => (readNick() !== "" ? initialRoom : ""));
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
  // Ведущий запускает гонки: это создатель комнаты, а без него — кто вошёл раньше всех
  const [isOwner, setIsOwner] = useState(false);
  const [hostInfo, setHostInfo] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [spectating, setSpectating] = useState(false);
  const [banned, setBanned] = useState<Banned[]>([]);
  const spectatingRef = useRef(false);
  const isOwnerRef = useRef(false);
  const leaderRef = useRef<{ id: string; name: string } | null>(null);
  const leaderTimerRef = useRef<number | undefined>(undefined);
  const joinedAtRef = useRef(0);
  /** Кто был в комнате в прошлый раз: по разнице видно новичков. */
  const presentRef = useRef<Set<string>>(new Set());
  const isHost = hostInfo?.id === playerId;

  // Состояние гонки
  const [phase, setPhase] = useState<DuelPhase>("lobby");
  const [countdown, setCountdown] = useState(3);
  const [words, setWords] = useState<string[]>([]);
  const [players, setPlayers] = useState<Record<string, DuelPlayerState>>({});
  /** Участники текущей гонки. Кто зашёл позже, ждёт следующую. */
  const [racers, setRacers] = useState<string[]>([]);
  const roundRef = useRef<DuelRoundConfig | null>(null);
  const [roundId, setRoundId] = useState<number>();
  // Команды: что выбирает ведущий и какие они в текущей гонке
  const [teamMode, setTeamMode] = useState(false);
  const [fixedTeams, setFixedTeams] = useState<TeamMap>({});
  const [roundTeams, setRoundTeams] = useState<TeamMap | null>(null);
  const recordGame = useSessionStore((s) => s.recordGame);
  /** Победа засчитывается не сразу: чужой финиш может ещё идти по сети. */
  const judgeRef = useRef<(() => void) | null>(null);
  const playersRef = useRef(players);
  const racersRef = useRef(racers);
  useEffect(() => {
    playersRef.current = players;
    racersRef.current = racers;
  }, [players, racers]);
  /** Последний прогресс каждого: не теряется, если у игрока моргнула связь. */
  const historyTimerRef = useRef<number | undefined>(undefined);
  const progressRef = useRef<Record<string, DuelPlayerState>>({});

  // Локальный ввод
  const [wordIdx, setWordIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctChars, setCorrectChars] = useState(0);
  const [wrongInput, setWrongInput] = useState(false);
  // Слова, пропущенные с ошибкой (Пробел на неверном слове) — подчёркиваем красным, как на Monkeytype
  /** Нажали Пробел на слове с ошибкой: показываем, что его надо исправить. */
  const [needsFix, setNeedsFix] = useState(false);
  const [inputFocused, setInputFocused] = useState(true);
  const raceTextRef = useRef<HTMLDivElement | null>(null);

  const presenceMeta = useCallback(
    (name: string): DuelPresenceMeta => ({
      name: cleanPlayerName(name) || "Игрок",
      host: isOwnerRef.current,
      spectator: spectatingRef.current,
      joinedAt: joinedAtRef.current,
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
    if (isOwnerRef.current) writeOwnedRoom({ code: roomCode, spectator: on });
    if (inRoom) {
      writeSeat({ game: "race", room: roomCode, id: playerId, joinedAt: joinedAtRef.current, host: isOwner, spectator: on });
    }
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
    writeOwnedRoom(null);
    setIsOwner(false);
    isOwnerRef.current = false;
    window.clearTimeout(leaderTimerRef.current);
    leaderRef.current = null;
    setHostInfo(null);
    setSpectating(false);
    spectatingRef.current = false;
    setRoomCode("");
    setPlayers({});
    setRacers([]);
    roundRef.current = null;
    progressRef.current = {};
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
      judgeRef.current?.();
      roundRef.current = config;
      setRoundId(config.seed);
      setRoundTeams(config.teams ?? null);
      progressRef.current = {};
      setRacers([
        ...new Set([
          ...(config.racers ?? []),
          ...(spectatingRef.current ? [] : [playerId]),
          ...(includeBot ? ["bot-1"] : []),
        ]),
      ]);
      setPackId(config.packId);
      setWordCount(config.wordCount);
      setWords(roundWords);
      setWordIdx(0);
      setNeedsFix(false);
      setTyped("");
      setTotalKeystrokes(0);
      setCorrectChars(0);
      setWrongInput(false);
      setCountdown(3);
      startTimeRef.current = 0;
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

  /** Обновили страницу: продолжаем гонку с того же места. */
  const teamAwardRef = useRef(0);
  const resume = useCallback(
    (kept: KeptRace, awayMs: number) => {
      const { config } = kept;
      const mine = (id: string) => (id === kept.myId ? playerId : id);
      const all = Object.fromEntries(
        Object.values(kept.players).map((p) => [mine(p.id), { ...p, id: mine(p.id) }]),
      );
      const roundWords = generateRoundWords(config.packId, config.wordCount, config.seed);
      roundRef.current = config;
      progressRef.current = all;
      teamAwardRef.current = kept.awarded;
      setGameMode(kept.mode);
      setBotDiff(kept.botDiff);
      setRoundId(config.seed);
      setRoundTeams(config.teams ?? null);
      setPackId(config.packId);
      setWordCount(config.wordCount);
      setWords(roundWords);
      setPlayers(all);
      setRacers(kept.racers.map(mine));
      setWordIdx(kept.wordIdx);
      setTyped(kept.typed);
      setTotalKeystrokes(kept.totalKeystrokes);
      setCorrectChars(kept.correctChars);
      setWrongInput(!(roundWords[kept.wordIdx] ?? "").startsWith(kept.typed));
      setNeedsFix(false);
      const beforeStart = kept.phase === "countdown" ? kept.countdown * COUNT_MS - awayMs : 0;
      if (beforeStart > 0) {
        startTimeRef.current = 0;
        setCountdown(Math.ceil(beforeStart / COUNT_MS));
        setPhase("countdown");
        return;
      }
      // Отсчёт мог закончиться, пока страница открывалась
      const elapsedMs = kept.phase === "countdown" ? -beforeStart : kept.elapsedMs + awayMs;
      startTimeRef.current = performance.now() - elapsedMs;
      setCountdown(0);
      setPhase(kept.phase === "countdown" ? "playing" : kept.phase);
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    [playerId],
  );
  useOpenGame(() => {
    const config = roundRef.current;
    if (!config || phase === "lobby" || (gameMode === "friend" && !inRoom)) return null;
    const data: KeptRace = {
      myId: playerId,
      mode: gameMode,
      botDiff,
      config,
      phase,
      countdown,
      elapsedMs: startTimeRef.current > 0 ? performance.now() - startTimeRef.current : 0,
      players,
      racers,
      wordIdx,
      typed,
      totalKeystrokes,
      correctChars,
      awarded: teamAwardRef.current,
    };
    return { place: gameMode === "bot" ? "race" : `race:${roomCode}`, data };
  });
  useEffect(() => {
    // С ботом соперник ждёт: время без страницы не считаем
    const kept = initialRoom ? null : readOpenGame<KeptRace>("race");
    if (!kept) return;
    const id = window.setTimeout(() => resume(kept.data, 0), 0);
    return () => window.clearTimeout(id);
    // Только при открытии страницы
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    (code: string, created = false) => {
      const seat = readSeat("race", code);
      const asHost = created || Boolean(seat?.host);
      connRef.current?.leave();
      setRoomCode(code);
      setSearchParams({ game: "race", room: code });

      const owned = readOwnedRoom();
      const spectator = asHost && ((owned?.code === code && owned.spectator) || Boolean(seat?.spectator));
      if (asHost) writeOwnedRoom({ code, spectator });
      isOwnerRef.current = asHost;
      setIsOwner(asHost);
      window.clearTimeout(leaderTimerRef.current);
      const myself = { id: playerId, name: cleanPlayerName(nickname) || "Игрок" };
      leaderRef.current = asHost ? myself : null;
      setHostInfo(leaderRef.current);
      joinedAtRef.current = Date.now();
      writeSeat({ game: "race", room: code, id: playerId, joinedAt: joinedAtRef.current, host: asHost, spectator });
      setBanned([]);
      presentRef.current = new Set();
      spectatingRef.current = spectator;
      setSpectating(spectator);

      let lastList: DuelPlayerState[] = [];
      const self: DuelPlayerState = {
        id: playerId,
        name: cleanPlayerName(nickname) || "Игрок",
        progress: 0,
        wordIndex: 0,
        wpm: 0,
        accuracy: 100,
        finishedMs: null,
      };

      setPlayers(spectator ? {} : { [self.id]: self });
      setRacers([]);
      roundRef.current = null;
      progressRef.current = {};
      setInRoom(true);
      setPhase("lobby");
      const kept = readOpenGame<KeptRace>(`race:${code}`);
      if (kept?.data.myId === playerId) resume(kept.data, kept.awayMs);

      const setLeader = (next: DuelPlayerState | null) => {
        window.clearTimeout(leaderTimerRef.current);
        leaderTimerRef.current = undefined;
        const prev = leaderRef.current;
        leaderRef.current = next ? { id: next.id, name: next.name } : null;
        setHostInfo((old) =>
          old?.id === next?.id && old?.name === next?.name ? old : leaderRef.current,
        );
        if (prev && next && prev.id !== next.id) {
          if (next.id === playerId) toast.info("Ведущий вышел. Теперь гонки начинаешь ты");
          else if (prev.id === playerId && spectatingRef.current) {
            // Роль вернулась создателю: временный ведущий снова печатает со всеми
            spectatingRef.current = false;
            setSpectating(false);
            connRef.current?.updatePresence(presenceMeta(nickname));
          }
        }
      };

      const conn = joinDuelRoom(code, self, presenceMeta(nickname), {
        onStatus: (ok, reason) => {
          setConnected(ok);
          setConnReason(ok ? undefined : reason);
        },
        onPresence: (list) => {
          const leader = pickLeader(list);
          const before = leaderRef.current;
          const gone = before !== null && !list.some((p) => p.id === before.id);
          if (gone && !leader?.host) {
            // Может, у ведущего просто моргнула связь: немного ждём, потом передаём роль
            leaderTimerRef.current ??= window.setTimeout(() => {
              setLeader(pickLeader(lastList));
            }, LEADER_GRACE_MS);
          } else {
            setLeader(leader);
          }
          lastList = list;
          // Новичкам всё рассказывает старший из тех, кто уже был в комнате
          const known0 = presentRef.current;
          // Номер у вернувшегося прежний, а время входа новое: ему тоже надо всё рассказать
          const entry = (p: DuelPlayerState) => `${p.id}:${p.joinedAt}`;
          presentRef.current = new Set(list.map(entry));
          const newcomers = known0.has(`${playerId}:${joinedAtRef.current}`)
            ? list.filter((p) => !known0.has(entry(p)))
            : [];
          const iTell =
            newcomers.length > 0 &&
            pickLeader(list.filter((p) => known0.has(entry(p))))?.id === playerId;
          // Кто-то зашёл позже: ведущий делится счётом комнаты (один раз на всех зашедших)
          if (iTell) {
            window.clearTimeout(historyTimerRef.current);
            historyTimerRef.current = window.setTimeout(() => {
              const races = racesForStandings(
                useRaceHistory.getState().races,
                Date.now(),
                code,
              ).slice(0, 40);
              if (races.length > 0) connRef.current?.sendHistory(races);
            }, 1000);
          }
          // Кто-то зашёл посреди гонки: ведущий рассказывает ему, что происходит
          const round = roundRef.current;
          const known = playersRef.current;
          const lastOf = (id: string) => known[id] ?? progressRef.current[id] ?? list.find((p) => p.id === id);
          if (
            iTell &&
            round &&
            newcomers.some((p) => !p.spectator) &&
            (stillRacing(known, racersRef.current).length > 0 ||
              newcomers.some((p) => racersRef.current.includes(p.id) && lastOf(p.id)?.finishedMs == null))
          ) {
            connRef.current?.sendSync({
              config: { ...round, racers: racersRef.current },
              players: racersRef.current.flatMap((id) => lastOf(id) ?? []),
              elapsedMs: startTimeRef.current > 0 ? Math.round(performance.now() - startTimeRef.current) : undefined,
            });
          }
          setPlayers((prev) => {
            const next: Record<string, DuelPlayerState> = {};
            // Наблюдатель (ведущий, который только смотрит) в гонке не участвует
            for (const p of list.filter((x) => !x.spectator)) {
              const state = prev[p.id] ?? progressRef.current[p.id];
              next[p.id] = state ? { ...state, name: p.name } : p;
            }
            if (!spectatingRef.current && !next[self.id]) {
              next[self.id] = prev[self.id] ?? self;
            }
            return next;
          });
        },
        onKicked: () => {
          leaveRoom();
          toast.info("Ведущий убрал тебя из комнаты. Войти снова можно, когда он тебя вернёт");
        },
        onBans: setBanned,
        onStart: (config) => beginRound(config, false),
        onProgress: (remote) => {
          if (remote.id === playerId) return;
          // Сообщение из прошлой гонки
          if (roundRef.current && roundRef.current.seed !== remote.round) return;
          progressRef.current[remote.id] = remote;
          setPlayers((prev) => ({ ...prev, [remote.id]: remote }));
          setRacers((prev) =>
            prev.includes(remote.id) ? prev : [...prev, remote.id],
          );
        },
        onHistory: (races, from) => {
          if (from === playerId) return;
          const { save, races: mine } = useRaceHistory.getState();
          for (const race of races) {
            if (!Array.isArray(race?.results) || race.room !== code) continue;
            // Гонку, которую вёл этот компьютер, он знает лучше
            if (mine.some((r) => r.id === race.id && r.hosted)) continue;
            save({
              ...race,
              hosted: false,
              synced: false,
              results: race.results.map((r) => ({ ...r, me: r.name === self.name })),
            });
          }
        },
        onSync: ({ config, players: racing, elapsedMs }) => {
          if (roundRef.current?.seed === config.seed) {
            // Пока не было связи, остальные печатали дальше
            const newer = racing.filter(
              (p) => p.id !== playerId && p.progress > (progressRef.current[p.id]?.progress ?? 0),
            );
            for (const p of newer) progressRef.current[p.id] = p;
            if (newer.length > 0) {
              setPlayers((prev) => ({ ...prev, ...Object.fromEntries(newer.map((p) => [p.id, p])) }));
            }
            return;
          }
          roundRef.current = config;
          setRoundId(config.seed);
          setRoundTeams(config.teams ?? null);
          progressRef.current = Object.fromEntries(racing.map((p) => [p.id, p]));
          setPlayers((prev) => ({ ...prev, ...progressRef.current }));
          startTimeRef.current = elapsedMs === undefined ? 0 : performance.now() - elapsedMs;
          const mine = racing.find((p) => p.id === playerId);
          if (mine && mine.finishedMs === null && elapsedMs !== undefined && !spectatingRef.current) {
            // Вкладка закрылась посреди гонки: продолжаем с того же слова
            const roundWords = generateRoundWords(config.packId, config.wordCount, config.seed);
            const chars = roundWords.slice(0, mine.wordIndex).reduce((sum, w) => sum + w.length + 1, 0);
            setRacers(config.racers);
            setPackId(config.packId);
            setWordCount(config.wordCount);
            setWords(roundWords);
            setWordIdx(mine.wordIndex);
            setCorrectChars(chars);
            setTotalKeystrokes(Math.round((chars * 100) / Math.max(1, mine.accuracy)));
            setTyped("");
            setWrongInput(false);
            setNeedsFix(false);
            setPhase("playing");
            recordGame({ comebacks: 1 });
            toast.success("Ты снова в гонке. Печатай дальше!");
            requestAnimationFrame(() => inputRef.current?.focus());
            return;
          }
          // Допечатавший смотрит, как идут остальные; опоздавшего в этой гонке нет
          setRacers(mine?.finishedMs != null ? config.racers : config.racers.filter((id) => id !== playerId));
          setPhase("lobby");
        },
      });
      connRef.current = conn;
    },
    [nickname, beginRound, resume, leaveRoom, recordGame, setSearchParams, playerId, presenceMeta],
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
        forgetSeat(code);
        setJoinError(`Комнаты ${code} нет. Проверь цифры у ведущего.`);
        return;
      }
      if (lookup.kind !== null && lookup.kind !== "race") {
        toast.info("Это комната другой игры — открываю её");
        setSearchParams({ game: lookup.kind, room: code });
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
      !linkRoom ||
      !isSupabaseConfigured
    )
      return;
    autoJoinedRef.current = true;
    const id = window.setTimeout(() => {
      // Создатель обновил страницу: возвращаем его ведущим, даже если комната уже пуста
      const seat = readSeat("race", linkRoom);
      if (readOwnedRoom()?.code === linkRoom || seat?.host) openRoom(linkRoom, true);
      else if (seat && isReload()) openRoom(linkRoom);
      else void connectToRoom(linkRoom);
    }, 0);
    return () => window.clearTimeout(id);
  }, [linkRoom, connectToRoom, openRoom]);

  useEffect(() => {
    return () => {
      judgeRef.current?.();
      window.clearTimeout(leaderTimerRef.current);
      connRef.current?.leave();
      connRef.current = null;
    };
  }, []);

  // Гонка началась или закончилась: показываем её с начала, даже если страница была прокручена
  const rootRef = useRef<HTMLDivElement>(null);
  useTypeAnywhere(rootRef, phase === "playing" && !spectating);
  useCalmSpace(phase === "finished");
  useEffect(() => {
    if (phase === "countdown" || phase === "finished") rootRef.current?.scrollIntoView({ block: "start" });
  }, [phase]);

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
    }, COUNT_MS);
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

  // Запускает гонки один ведущий, чтобы их не начали двое сразу
  const canControl = gameMode !== "friend" || !inRoom || isHost;

  const handleStartMatch = () => {
    if (gameMode === "friend" && inRoom && !canControl) return;
    const config: DuelRoundConfig = {
      packId,
      wordCount,
      seed: Math.floor(Math.random() * 1_000_000_000),
      startedAt: Date.now(),
      racers: Object.keys(players).filter((id) => !players[id].isBot),
      ...(gameMode === "friend" && inRoom && teamMode
        ? { teams: assignTeams(Object.keys(players).sort(), fixedTeams) }
        : {}),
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
    // Дальше ведёт только верное слово, иначе гонку можно выиграть, не печатая.
    const completed = isCorrect && (hasTrailingSpace || isLastWord);

    if (completed) {
      soundSynth.playKeyClick();
      const nextCorrect = correctChars + currentWord.length + 1;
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
      setWordIdx(nextWordIdx);
      setTyped("");
      setWrongInput(false);
      setNeedsFix(false);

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
      connRef.current?.sendProgress({
        ...selfUpdate,
        round: roundRef.current?.seed ?? 0,
      });

      if (finishedMs !== null) {
        soundSynth.playSuccess();
        setPhase("finished");
        recordGame({ raceFinishes: 1 });
        const judge = () => {
          window.clearTimeout(timer);
          judgeRef.current = null;
          const field = racersRef.current.flatMap((id) => playersRef.current[id] ?? []);
          const beaten = field.some(
            (p) => p.id !== playerId && p.finishedMs !== null && p.finishedMs < finishedMs,
          );
          if (field.length < 2 || beaten) return;
          recordGame({ raceWins: 1 });
          bigParty();
        };
        const timer = window.setTimeout(judge, JUDGE_MS);
        judgeRef.current = judge;
      }
      return;
    }

    // Пробел на неверном слове не вставляем: просим исправить
    if (hasTrailingSpace) {
      setNeedsFix(candidate.length > 0);
      return;
    }
    setNeedsFix(false);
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
  const board = useMemo(
    () => sortedPlayers.filter((p) => racers.includes(p.id)),
    [sortedPlayers, racers],
  );
  const racing = stillRacing(players, racers);
  const nameOf = (p: DuelPlayerState) => shownNames[p.id] ?? p.name;
  const racingNames = shortNameList(racing.map(nameOf));
  const newcomers = sortedPlayers.filter((p) => !racers.includes(p.id));
  const lobbyTeams = assignTeams(
    sortedPlayers.map((p) => p.id).sort(),
    fixedTeams,
  );
  const scores = roundTeams ? teamScores(board, roundTeams) : null;
  const ahead = scores ? leadingTeam(scores) : null;
  const myTeam = roundTeams?.[playerId];
  const teamsDone = roundTeams !== null && racing.length === 0 && board.length > 1;

  // Все допечатали: победившей команде — праздник и наклейка
  useEffect(() => {
    const seed = roundRef.current?.seed ?? 0;
    if (!teamsDone || phase !== "finished" || teamAwardRef.current === seed) return;
    teamAwardRef.current = seed;
    if (ahead !== null && ahead === myTeam) {
      recordGame({ teamWins: 1 });
      bigParty();
    }
  }, [teamsDone, phase, ahead, myTeam, recordGame]);
  const myPlace = board.findIndex((p) => p.id === playerId) + 1;
  const online = gameMode === "friend" && inRoom;
  const myName = shownNames[playerId] ?? cleanPlayerName(nickname);
  const runningId = racing.length > 0 ? roundId : undefined;

  // Наблюдатель сам не печатает, поэтому итоги ему открываются, когда финишировали все
  const spectatorDone =
    spectating &&
    phase === "playing" &&
    racing.length === 0;

  // Пишем гонку в историю с первого финиша и дополняем, пока приходят остальные
  const saveRace = useRaceHistory((st) => st.save);
  useEffect(() => {
    const round = roundRef.current;
    if (!online || !round || !board.some((p) => p.finishedMs !== null)) return;
    saveRace({
      id: round.seed,
      at: Date.now(),
      room: roomCode,
      packId: round.packId,
      wordCount: round.wordCount,
      results: toResults(board, (p) => shownNames[p.id] ?? p.name, playerId),
      hosted: isHost,
    });
  }, [online, board, shownNames, roomCode, playerId, saveRace, isHost]);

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

  const kickPanel = online && isHost && (
    <KickPanel
      people={sortedPlayers.filter((p) => p.id !== playerId).map((p) => ({ id: p.id, name: nameOf(p) }))}
      banned={banned}
      onKick={(id) => connRef.current?.kick(id)}
      onReturn={(id) => connRef.current?.unkick(id)}
    />
  );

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
        readOnly={Boolean(activeProfile()?.studentId)}
        title={activeProfile()?.studentId ? "Имя из списка класса" : undefined}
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
        <p className="text-base text-error">
          Без имени друзья не узнают, кто ты в гонке.
        </p>
      )}
    </div>
  );

  return (
    <div ref={rootRef} className="flex scroll-mt-40 flex-col gap-4 sm:scroll-mt-18">
      {inRoom && phase !== "lobby" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-card px-4 py-2.5">
          <div className="flex items-center gap-2 text-base">
            {connected ? (
              <Wifi className="h-4 w-4 text-success" />
            ) : (
              <WifiOff className="h-4 w-4 text-warning" />
            )}
            <span className="text-text-secondary">Комната гонки:</span>
            <strong className="font-mono text-base text-text-primary">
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
            className="cursor-pointer rounded-lg border border-border-subtle bg-bg-elevated min-h-10 px-3 text-base text-text-secondary hover:border-border-strong hover:text-text-primary"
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

          {online && <RaceTop room={roomCode} myName={myName} runningId={runningId} />}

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
                  <span className="text-base font-semibold text-text-secondary">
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
                  <span className="text-base font-semibold text-text-secondary">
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
                    className="rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-base font-semibold text-error"
                  >
                    {joinError}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 text-base text-text-faint">
                <span className="h-px flex-1 bg-border-subtle" />
                или
                <span className="h-px flex-1 bg-border-subtle" />
              </div>

              <button
                type="button"
                onClick={() => void createRoom()}
                disabled={checking}
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border-strong bg-bg-elevated px-4 text-base font-semibold text-text-primary transition-colors hover:bg-surface-hover"
              >
                <Users className="h-4 w-4" />Я веду урок: создать комнату
              </button>
            </section>
          )}

          {gameMode === "friend" && inRoom && (
            <section className="flex flex-col gap-5 rounded-2xl border border-border-subtle bg-bg-card p-5 shadow-card">
              <div className="flex flex-col items-center gap-2 text-center">
                <span className="text-base font-semibold text-text-muted">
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
                    ? "Назови эти цифры детям. Они жмут «Игры», пишут имя и вводят код сверху."
                    : racing.length > 0
                      ? "Ты в комнате."
                      : "Ты в комнате. Подожди, пока ведущий начнёт гонку."}
                </p>
                {isHost &&
                  ["localhost", "127.0.0.1"].includes(
                    window.location.hostname,
                  ) && (
                    <p className="max-w-md rounded-lg bg-warning/15 px-3 py-2 text-base text-warning">
                      Сайт открыт по адресу localhost: на других компьютерах он
                      не откроется. Открой боевой адрес сайта.
                    </p>
                  )}
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated min-h-10 px-3 text-base font-semibold text-text-primary hover:bg-surface-hover"
                  >
                    {copiedLink ? (
                      <Check className="h-4 w-4 text-success" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedLink ? "Ссылка скопирована" : "Скопировать ссылку"}
                  </button>
                  <button
                    type="button"
                    onClick={leaveRoom}
                    className="cursor-pointer rounded-lg border border-border-subtle min-h-10 px-3 text-base font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                  >
                    Выйти из комнаты
                  </button>
                </div>
              </div>

              {racing.length > 0 && (
                <p
                  role="status"
                  className="rounded-xl border border-border-strong bg-bg-elevated px-4 py-3 text-base text-text-primary"
                >
                  <strong>Сейчас идёт гонка.</strong> Ещё печатают: {racingNames}.{" "}
                  {canControl
                    ? "Если начать новую, эта прервётся."
                    : "Следующая гонка откроется у тебя сама."}
                </p>
              )}

              {!connected && (
                <ConnectionHelp
                  reason={connReason}
                  onRetry={() => openRoom(roomCode, isOwner)}
                />
              )}

              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-base font-semibold text-text-primary">
                    Участники: {sortedPlayers.length}
                  </span>
                  {connected && (
                    <span className="inline-flex items-center gap-1.5 text-base text-success">
                      <Wifi className="h-4 w-4" /> на связи
                    </span>
                  )}
                </div>
                {canControl && (
                  <Segmented
                    label="Как соревнуемся"
                    value={teamMode ? "teams" : "solo"}
                    onChange={(v) => setTeamMode(v === "teams")}
                    options={[
                      { value: "solo", label: "Каждый за себя" },
                      { value: "teams", label: "Две команды" },
                    ]}
                  />
                )}
                {canControl && teamMode ? (
                  <TeamPicker
                    players={sortedPlayers.map((p) => ({ id: p.id, name: shownNames[p.id] ?? p.name }))}
                    teams={lobbyTeams}
                    onMove={(id) =>
                      setFixedTeams({ ...lobbyTeams, [id]: lobbyTeams[id] === 0 ? 1 : 0 })
                    }
                    onShuffle={() => setFixedTeams(shuffleTeams(sortedPlayers.map((p) => p.id)))}
                  />
                ) : (
                <ul
                  className="grid gap-2 sm:grid-cols-2"
                  data-testid="lobby-players"
                >
                  {sortedPlayers.length === 0 && (
                    <li className="rounded-xl border border-dashed border-border-subtle px-3 py-3 text-base text-text-muted sm:col-span-2">
                      Пока никого нет. Ждём детей…
                    </li>
                  )}
                  {sortedPlayers.map((p) => (
                    <PlayerChip
                      key={p.id}
                      name={shownNames[p.id] ?? p.name}
                      you={p.id === playerId}
                      host={hostInfo?.id === p.id}
                      action={
                        isHost &&
                        p.id !== playerId && <KickButton name={nameOf(p)} onKick={() => connRef.current?.kick(p.id)} />
                      }
                    />
                  ))}
                </ul>
                )}
                {teamMode ? kickPanel : isHost && <BannedList people={banned} onReturn={(id) => connRef.current?.unkick(id)} />}
                {isHost && isOwner && <RaceTopHint />}
                {isHost && spectating && (
                  <p className="text-base text-text-muted">
                    Ты ведёшь урок и сам не печатаешь, поэтому тебя нет в
                    списке.
                  </p>
                )}
              </div>

              {canControl ? (
                <>
                  <div className="flex flex-col gap-3 border-t border-border-subtle pt-4">
                    <span className="text-base font-semibold text-text-primary">
                      Настройки гонки
                    </span>
                    <PackPicker value={packId} onChange={setPackId} />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold text-text-secondary">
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
                        <label className="flex cursor-pointer items-center gap-2 text-base text-text-secondary">
                          <input
                            type="checkbox"
                            checked={spectating}
                            onChange={(e) => toggleSpectating(e.target.checked)}
                            className="h-4 w-4 cursor-pointer accent-[var(--bl-accent)]"
                          />
                          <Eye className="h-4 w-4" />Я только смотрю, не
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
                  className="flex items-center justify-center gap-3 rounded-xl border border-border-subtle bg-bg-elevated px-4 py-4 text-base text-text-secondary"
                >
                  {hostInfo && <Avatar name={hostInfo.name} />}
                  <span>
                    {racing.length > 0 ? "Новую гонку начнёт " : "Ждём, пока "}
                    <strong className="text-text-primary">
                      {hostInfo?.name ?? "ведущий"}
                    </strong>
                    {racing.length > 0 ? "." : " начнёт гонку."}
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
          {phase === "countdown" && (
            <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-border-subtle bg-bg-card">
              <span className="font-mono text-8xl font-bold text-text-primary">
                {countdown > 0 ? countdown : "СТАРТ!"}
              </span>
              {myTeam !== undefined && (
                <span className={cn("mt-3 rounded-lg px-4 py-1.5 text-xl font-bold text-white", TEAM_BG[myTeam])}>
                  Твоя команда: {TEAM_NAMES[myTeam]}
                </span>
              )}
              <span className="mt-3 text-base text-text-secondary">
                {activePack.title}. Печатаем на {activePack.lang === "RU" ? "русском" : "английском"}
              </span>
            </div>
          )}

          {phase === "playing" && spectating && !spectatorDone && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-border-subtle bg-bg-card p-6 text-base text-text-secondary"
            >
              <Eye className="h-5 w-5" />
              Ещё печатают: {racingNames}. Итоги появятся, когда все закончат.
              <button
                type="button"
                onClick={() => setPhase("lobby")}
                className="cursor-pointer rounded-lg border border-border-strong bg-bg-card px-4 py-2 text-base font-semibold text-text-primary hover:bg-surface-hover"
              >
                Не ждать
              </button>
            </div>
          )}

          {phase === "playing" && !spectating && (
            <div className="relative flex flex-col items-center gap-5 rounded-xl border border-border-subtle bg-bg-card p-6 sm:p-8">
              <p
                role="status"
                className={cn(
                  "text-base font-semibold",
                  needsFix || wrongInput ? "text-error" : "text-text-secondary"
                )}
              >
                {needsFix || wrongInput
                  ? (typingProblem(words[wordIdx] ?? "", typed, activePack.lang) ?? "Допиши слово до конца, потом жми Пробел")
                  : "Печатай текст и жми Пробел после каждого слова"}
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
                      return (
                        <span key={key}>
                          <span className="whitespace-nowrap text-text-primary">{word}</span>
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
                    Печатай дальше или нажми сюда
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
              <h2 className="text-2xl font-bold text-text-primary">
                {roundTeams
                  ? teamsDone
                    ? ahead === null
                      ? "Ничья! Команды печатают одинаково"
                      : `Побеждают ${TEAM_NAMES[ahead]}!`
                    : ahead === null
                      ? "Финиш! Команды идут вровень"
                      : `Финиш! Пока впереди ${TEAM_NAMES[ahead]}`
                  : spectating
                  ? "Гонка закончена!"
                  : myPlace === 1
                    ? "Победа! У тебя первое место"
                    : `Финиш! Твоё место: ${myPlace} из ${board.length}`}
              </h2>
              {scores && <TeamRope scores={scores} mine={myTeam} />}
              {!scores && <div className="w-full pt-1">
                <Podium
                  steps={Math.min(3, board.length)}
                  places={board.slice(0, 3).flatMap((p) =>
                    p.finishedMs === null
                      ? []
                      : [{ name: nameOf(p), note: formatFinishMs(p.finishedMs), me: p.id === playerId }],
                  )}
                />
              </div>}
              {online && (
                <p className="max-w-lg text-base text-text-secondary" role="status">
                  {racing.length > 0
                    ? `Ещё печатают: ${racingNames}. `
                    : "Все закончили. "}
                  {canControl
                    ? racing.length > 0
                      ? "Подожди их или начни новую гонку сейчас."
                      : "Можно начинать новую гонку."
                    : `Новую гонку начнёт ${hostInfo?.name ?? "ведущий"}. Она откроется сама, выходить не нужно.`}
                </p>
              )}
              {online && newcomers.length > 0 && (
                <p className="text-base text-text-secondary">
                  Ждут следующую гонку: {shortNameList(newcomers.map(nameOf))}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {canControl && (
                  <button
                    type="button"
                    onClick={handleStartMatch}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-5 py-2.5 text-base font-bold text-white hover:bg-accent-hover"
                  >
                    <RotateCcw className="h-4 w-4" />
                    {!online
                      ? "Ещё раз"
                      : racing.length > 0
                        ? "Не ждать, начать новую"
                        : `Новая гонка для всех (${sortedPlayers.length})`}
                  </button>
                )}
                {canControl && (
                  <button
                    type="button"
                    onClick={() => setPhase("lobby")}
                    className="cursor-pointer rounded-lg border border-border-subtle bg-bg-card px-5 py-2.5 text-base font-medium text-text-primary hover:bg-surface-hover"
                  >
                    Выбрать другие слова
                  </button>
                )}
              </div>
            </div>
          )}

          {scores && phase === "playing" && !spectatorDone && <TeamRope scores={scores} mine={myTeam} />}

          {online && (phase === "finished" || spectatorDone) && (
            <RaceScore room={roomCode} myName={myName} runningId={runningId} />
          )}

          {kickPanel}

          <div className={cn(
              "grid gap-x-8 gap-y-4 rounded-xl border border-border-subtle bg-bg-card p-5",
              board.length > 6 && "md:grid-cols-2",
            )}
            data-testid="race-board">
            {board.map((p, idx) => {
              const isSelf = p.id === playerId;
              const finished = p.finishedMs !== null;
              return (
                <div key={p.id} className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 text-base">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-lg font-bold text-text-primary">
                      {finished && idx === 0 && (
                        <Trophy className="h-5 w-5 text-warning" />
                      )}
                      {roundTeams?.[p.id] !== undefined && (
                        <span
                          title={TEAM_NAMES[roundTeams[p.id]]}
                          className={cn("h-4 w-4 shrink-0 rounded-full", TEAM_BG[roundTeams[p.id]])}
                        >
                          <span className="sr-only">{TEAM_NAMES[roundTeams[p.id]]}</span>
                        </span>
                      )}
                      {shownNames[p.id] ?? p.name}
                      {isSelf && (
                        <span className="text-base font-normal text-text-muted">
                          (ты)
                        </span>
                      )}
                    </span>
                    <span className="text-base text-text-secondary tabular-nums">
                      <strong className="text-base text-text-primary">
                        {p.wordIndex} из {words.length}
                      </strong>{" "}
                      слов, {p.wpm} в минуту
                      {finished ? `, время ${formatFinishMs(p.finishedMs!)}` : ""}
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full bg-bg-elevated">
                    <div
                      style={{ width: `${p.progress}%` }}
                      className={cn(
                        "h-full rounded-full transition-all duration-150",
                        roundTeams?.[p.id] !== undefined
                          ? TEAM_BG[roundTeams[p.id]]
                          : finished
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
        </div>
      )}

      {gameMode === "friend" &&
        (phase === "lobby" || phase === "finished" || spectatorDone) && (
          <div
            className={cn(
              "flex flex-col gap-6",
              phase === "lobby" && "mx-auto w-full max-w-2xl",
            )}
          >
            {!inRoom && <RaceTop myName={myName} />}
            <RaceHistory runningId={runningId} />
          </div>
        )}
    </div>
  );
}
