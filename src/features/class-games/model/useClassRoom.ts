import { useCallback, useEffect, useRef, useState } from "react";
import { type ChainVersion, compareVersions, NO_VERSION, pickTeller, visitKey } from "@/features/word-chain";
import { LEADER_GRACE_MS, pickLeader } from "@/features/word-duel";
import type { Banned } from "@/shared/api";
import { isReload, playerIdOfTab, readOpenGame, readSeat, useOpenGame, writeSeat } from "@/shared/lib";
import { type ClassGameId, isClassGame, treeGoal } from "./games";
import {
  type ClassPeer,
  type ClassRoomConnection,
  type ClassState,
  type ClassWire,
  joinClassRoom,
  type Scores,
} from "./classRoom";
import { newSeed } from "./random";

export const COUNTDOWN_MS = 3_000;
/** Что запоминаем о комнате: после F5 её может быть некому рассказать. */
interface KeptRoom {
  myId: string;
  state: ClassState;
  version: ChainVersion;
  scores: Scores;
  names: Record<string, string>;
}
const LOBBY: ClassState = { game: "tree", round: null };

/** Комната игр классом: связь, ведущий, выбранная игра и счёт раунда. */
export function useClassRoom(linkRoom: string, onKicked: () => void) {
  const [seat] = useState(() => readSeat("class", linkRoom));
  const [myId] = useState(playerIdOfTab);
  const [code, setCode] = useState("");
  const [connected, setConnected] = useState(false);
  const [reason, setReason] = useState<string>();
  const [peers, setPeers] = useState<ClassPeer[]>([]);
  const [leader, setLeader] = useState<ClassPeer | null>(null);
  const [state, setState] = useState<ClassState>(LOBBY);
  const [scores, setScores] = useState<Scores>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [banned, setBanned] = useState<Banned[]>([]);
  /** Раунд, который у кого-то уже закончился раньше времени: ёлка наряжена. */
  const [doneRound, setDoneRound] = useState(0);

  const connRef = useRef<ClassRoomConnection | null>(null);
  const meRef = useRef<ClassPeer | null>(null);
  const peersRef = useRef<ClassPeer[]>([]);
  const leaderRef = useRef<ClassPeer | null>(null);
  const leaderTimerRef = useRef<number | undefined>(undefined);
  const welcomeTimerRef = useRef<number | undefined>(undefined);
  const stateRef = useRef<ClassState>(LOBBY);
  const scoresRef = useRef<Scores>({});
  const namesRef = useRef<Record<string, string>>({});
  const versionRef = useRef<ChainVersion>(NO_VERSION);
  const onKickedRef = useRef(onKicked);
  useEffect(() => {
    onKickedRef.current = onKicked;
  });

  const show = useCallback((next: ClassState, version: ChainVersion) => {
    if (next.round?.id !== stateRef.current.round?.id) {
      scoresRef.current = {};
      namesRef.current = {};
      setScores({});
      setNames({});
    }
    stateRef.current = next;
    versionRef.current = version;
    setState(next);
  }, []);

  /** Счёт только растёт: опоздавшее сообщение его не уменьшит. */
  const addScores = useCallback((more: Scores, whose: Record<string, string>) => {
    const next = { ...scoresRef.current };
    for (const [id, n] of Object.entries(more)) {
      if (typeof n === "number" && Number.isFinite(n)) next[id] = Math.max(next[id] ?? 0, n);
    }
    scoresRef.current = next;
    namesRef.current = { ...namesRef.current, ...whose };
    setScores(next);
    setNames(namesRef.current);
  }, []);

  const sendCurrent = useCallback(() => {
    const { game, round } = stateRef.current;
    const wire: ClassWire = {
      version: versionRef.current,
      game,
      round: round && { id: round.id, seed: round.seed, goal: round.goal, elapsedMs: Date.now() - round.startedAtMs },
      scores: scoresRef.current,
      names: namesRef.current,
    };
    connRef.current?.sendState(wire);
  }, []);

  const commit = useCallback(
    (next: ClassState) => {
      show(next, { rev: versionRef.current.rev + 1, by: myId, forced: false });
      sendCurrent();
    },
    [myId, show, sendCurrent],
  );

  const open = useCallback(
    (room: string, name: string, asHost: boolean, game: ClassGameId = LOBBY.game) => {
      connRef.current?.leave();
      window.clearTimeout(leaderTimerRef.current);
      const back = readSeat("class", room);
      const me: ClassPeer = {
        id: myId,
        name,
        joinedAt: back?.joinedAt ?? Date.now(),
        host: back?.host ?? asHost,
        spectator: back?.spectator ?? false,
        visit: Date.now(),
      };
      meRef.current = me;
      writeSeat({ game: "class", room, id: myId, joinedAt: me.joinedAt, host: me.host, spectator: me.spectator });
      setCode(room);
      setPeers([me]);
      peersRef.current = [me];
      setBanned([]);
      const setLead = (next: ClassPeer | null) => {
        window.clearTimeout(leaderTimerRef.current);
        leaderTimerRef.current = undefined;
        leaderRef.current = next;
        setLeader(next);
      };
      setLead(me.host ? me : null);
      // Новая комната сразу с выбранной игрой; вошедшие узнают её от ведущего
      const kept = readOpenGame<KeptRoom>(`class:${room}`)?.data;
      if (kept?.myId === myId) {
        show(kept.state, kept.version);
        addScores(kept.scores, kept.names);
      } else show({ game, round: null }, asHost ? { rev: 1, by: myId, forced: false } : NO_VERSION);

      connRef.current = joinClassRoom(room, me, {
        onStatus: (ok, why) => {
          setConnected(ok);
          setReason(ok ? undefined : why);
        },
        onPresence: (list) => {
          const before = peersRef.current;
          peersRef.current = list;
          setPeers(list);
          const best = pickLeader(list);
          const current = leaderRef.current;
          if (current && !list.some((p) => p.id === current.id) && !best?.host) {
            // Может, у ведущего просто моргнула связь: немного ждём, потом передаём роль
            leaderTimerRef.current ??= window.setTimeout(() => setLead(pickLeader(peersRef.current)), LEADER_GRACE_MS);
          } else {
            setLead(best);
          }
          // Вошедшим рассказывает кто-то один
          if (pickTeller(new Set(before.map(visitKey)), list)?.id === myId && versionRef.current.rev > 0) {
            window.clearTimeout(welcomeTimerRef.current);
            welcomeTimerRef.current = window.setTimeout(sendCurrent, 400);
          }
        },
        onKicked: () => onKickedRef.current(),
        onBans: setBanned,
        onState: (wire) => {
          if (!isClassGame(wire.game)) return;
          const order = compareVersions(wire.version, versionRef.current);
          if (order < 0) {
            const others = peersRef.current.filter((p) => p.id !== wire.version.by);
            if (pickLeader(others)?.id === myId) sendCurrent();
            return;
          }
          if (order > 0) {
            const { round } = wire;
            show(
              {
                game: wire.game,
                round: round && { id: round.id, seed: round.seed, goal: round.goal, startedAtMs: Date.now() - round.elapsedMs },
              },
              wire.version,
            );
          }
          addScores(wire.scores, wire.names);
        },
        onScore: (m) => {
          if (m.round !== stateRef.current.round?.id) return;
          addScores({ [m.id]: m.score }, { [m.id]: m.name });
          if (m.final) setDoneRound(m.round);
        },
      });
    },
    [myId, show, sendCurrent, addScores],
  );

  useOpenGame(() => {
    if (!code || versionRef.current.rev === 0) return null;
    const data: KeptRoom = {
      myId,
      state: stateRef.current,
      version: versionRef.current,
      scores: scoresRef.current,
      names: namesRef.current,
    };
    return { place: `class:${code}`, data };
  });

  const leave = useCallback(() => {
    connRef.current?.leave();
    connRef.current = null;
    window.clearTimeout(leaderTimerRef.current);
    setCode("");
    setConnected(false);
    setPeers([]);
    peersRef.current = [];
    leaderRef.current = null;
    setLeader(null);
    show(LOBBY, NO_VERSION);
  }, [show]);

  useEffect(
    () => () => {
      window.clearTimeout(leaderTimerRef.current);
      window.clearTimeout(welcomeTimerRef.current);
      connRef.current?.leave();
      connRef.current = null;
    },
    [],
  );

  const pick = useCallback((game: ClassGameId) => commit({ game, round: null }), [commit]);

  const start = useCallback(() => {
    const id = newSeed();
    const players = peersRef.current.filter((p) => !p.spectator).length;
    commit({
      game: stateRef.current.game,
      round: { id, seed: id, startedAtMs: Date.now() + COUNTDOWN_MS, goal: treeGoal(players) },
    });
  }, [commit]);

  /** Мой счёт: себе сразу, остальным — когда позволит связь. */
  const score = useCallback(
    (n: number, name: string, final = false) => {
      const round = stateRef.current.round;
      if (!round) return;
      addScores({ [myId]: n }, { [myId]: name });
      const toys = Object.values(scoresRef.current).reduce((sum, x) => sum + x, 0);
      const full = !final && stateRef.current.game === "tree" && toys >= round.goal;
      connRef.current?.sendScore({ round: round.id, id: myId, name, score: n, final: final || full }, full);
    },
    [myId, addScores],
  );

  const kick = useCallback((id: string) => connRef.current?.kick(id), []);
  const unkick = useCallback((id: string) => connRef.current?.unkick(id), []);

  const setSpectator = useCallback(
    (spectator: boolean) => {
      if (!meRef.current) return;
      const me = { ...meRef.current, spectator };
      meRef.current = me;
      writeSeat({ game: "class", room: code, id: myId, joinedAt: me.joinedAt, host: me.host, spectator });
      connRef.current?.update(me);
    },
    [code, myId],
  );

  return {
    myId,
    /** После F5 возвращаемся в свою комнату, даже если в ней больше никого нет. */
    returning: seat !== null && (seat.host || isReload()),
    code,
    connected,
    reason,
    peers,
    leader,
    leading: leader?.id === myId,
    state,
    scores,
    names,
    banned,
    doneRound,
    open,
    leave,
    pick,
    start,
    score,
    kick,
    unkick,
    setSpectator,
  };
}
