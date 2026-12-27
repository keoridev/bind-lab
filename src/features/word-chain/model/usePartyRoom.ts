import { useCallback, useEffect, useRef, useState } from "react";
import { LEADER_GRACE_MS, pickLeader } from "@/features/word-duel";
import type { Banned } from "@/shared/api";
import { isReload, playerIdOfTab, readOpenGame, readSeat, useOpenGame, writeSeat } from "@/shared/lib";
import { Absence, goneLimit } from "./absence";
import { pickRandomStartingLetter } from "./chainEngine";
import { type ChainVersion, compareVersions, NO_VERSION } from "./chainSync";
import type { ChainCategory } from "./dictionary";
import {
  activeParty,
  alivePlayers,
  answerParty,
  createPartyLobby,
  dropGone,
  missParty,
  type PartyState,
  returnParty,
  startParty,
  turnLimitMs,
} from "./partyEngine";
import { joinPartyRoom, type PartyPeer, type PartyRoomConnection } from "./partyRoom";
import { pickTeller, visitKey } from "./roomVisit";

/** Слово могло уйти в последний миг: ведущий ждёт его чуть дольше, чем показывают часы. */
const LATE_WORD_MS = 1_200;
/** Ведущий завис: через столько ход закрывает следующий по старшинству. */
const BACKUP_MS = 6_000;
/** После F5 сначала слушаем комнату: вдруг без нас ход уже сделали. */
export const LISTEN_MS = 1_200;
/** Слово потерялось в пути — отправляем ещё раз. */
const RESEND_MS = 1_500;

export interface PartyOptions {
  category: ChainCategory;
  turnMs: number;
  lives: number;
}

function shuffled<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Комната цепочки всем классом: связь, роль ведущего и ход партии. */
export function usePartyRoom(linkRoom: string, onKicked: () => void) {
  const [seat] = useState(() => readSeat("party", linkRoom));
  const [myId] = useState(playerIdOfTab);
  const [code, setCode] = useState("");
  const [connected, setConnected] = useState(false);
  const [reason, setReason] = useState<string>();
  const [peers, setPeers] = useState<PartyPeer[]>([]);
  const [leader, setLeader] = useState<PartyPeer | null>(null);
  const [state, setState] = useState<PartyState>(createPartyLobby);
  const [banned, setBanned] = useState<Banned[]>([]);

  const connRef = useRef<PartyRoomConnection | null>(null);
  const meRef = useRef<PartyPeer | null>(null);
  const peersRef = useRef<PartyPeer[]>([]);
  const leaderRef = useRef<PartyPeer | null>(null);
  const leaderTimerRef = useRef<number | undefined>(undefined);
  const welcomeTimerRef = useRef<number | undefined>(undefined);
  const stateRef = useRef(state);
  const versionRef = useRef<ChainVersion>(NO_VERSION);
  /** До этого времени ходы не закрываем. */
  const listenUntilRef = useRef(0);
  const onKickedRef = useRef(onKicked);
  useEffect(() => {
    onKickedRef.current = onKicked;
  });
  const [absence] = useState(() => new Absence());
  const pendingRef = useRef<{ word: string; count: number; sentAt: number } | null>(null);

  const show = useCallback((next: PartyState, version: ChainVersion) => {
    stateRef.current = next;
    versionRef.current = version;
    setState(next);
  }, []);

  const sendCurrent = useCallback(() => {
    const s = stateRef.current;
    connRef.current?.sendState({
      ...s,
      version: versionRef.current,
      elapsedMs: Math.max(0, Date.now() - s.turnStartedAtMs),
    });
  }, []);

  const commit = useCallback(
    (next: PartyState, forced = false) => {
      if (next === stateRef.current) return;
      show(next, { rev: versionRef.current.rev + 1, by: myId, forced });
      sendCurrent();
    },
    [myId, show, sendCurrent],
  );

  const isLeader = useCallback(() => leaderRef.current?.id === myId, [myId]);

  const receiveWord = useCallback(
    (playerId: string, word: string) => {
      if (isLeader()) commit(answerParty(stateRef.current, playerId, word, Date.now()));
    },
    [commit, isLeader],
  );

  const open = useCallback(
    (room: string, name: string, asHost: boolean) => {
      connRef.current?.leave();
      window.clearTimeout(leaderTimerRef.current);
      const back = readSeat("party", room);
      const me: PartyPeer = {
        id: myId,
        name,
        joinedAt: back?.joinedAt ?? Date.now(),
        host: back?.host ?? asHost,
        spectator: back?.spectator ?? false,
        visit: Date.now(),
      };
      meRef.current = me;
      writeSeat({ game: "party", room, id: myId, joinedAt: me.joinedAt, host: me.host, spectator: me.spectator });
      setCode(room);
      setPeers([me]);
      peersRef.current = [me];
      absence.clear();
      setBanned([]);
      pendingRef.current = null;
      const setLead = (next: PartyPeer | null) => {
        window.clearTimeout(leaderTimerRef.current);
        leaderTimerRef.current = undefined;
        leaderRef.current = next;
        setLeader(next);
      };
      setLead(me.host ? me : null);
      const kept = readOpenGame<{ myId: string; state: PartyState; version: ChainVersion }>(`party:${room}`)?.data;
      const mine = kept?.myId === myId ? kept : null;
      listenUntilRef.current = mine ? Infinity : 0;
      show(mine?.state ?? createPartyLobby(), mine?.version ?? NO_VERSION);

      connRef.current = joinPartyRoom(room, me, {
        onStatus: (ok, why) => {
          setConnected(ok);
          if (ok && listenUntilRef.current === Infinity) listenUntilRef.current = Date.now() + LISTEN_MS;
          setReason(ok ? undefined : why);
        },
        onPresence: (list) => {
          const before = peersRef.current;
          peersRef.current = list;
          setPeers(list);
          const present = new Set(list.map((p) => p.id));
          absence.update(stateRef.current.players, list);
          const best = pickLeader(list);
          const current = leaderRef.current;
          if (current && !present.has(current.id) && !best?.host) {
            // Может, у ведущего просто моргнула связь: немного ждём, потом передаём роль
            leaderTimerRef.current ??= window.setTimeout(
              () => setLead(pickLeader(peersRef.current)),
              LEADER_GRACE_MS,
            );
          } else {
            setLead(best);
          }
          // Кто-то вошёл: старший из тех, кто уже был, рассказывает, что происходит (раз на всех вошедших)
          const teller = pickTeller(new Set(before.map(visitKey)), list);
          if (teller?.id === myId && versionRef.current.rev > 0) {
            window.clearTimeout(welcomeTimerRef.current);
            welcomeTimerRef.current = window.setTimeout(sendCurrent, 400);
          }
        },
        onKicked: () => onKickedRef.current(),
        onBans: setBanned,
        onWord: receiveWord,
        onState: ({ version, elapsedMs, ...rest }) => {
          const order = compareVersions(version, versionRef.current);
          if (order < 0) {
            // Отставшему (например, ведущему после F5) верное состояние присылает кто-то один
            const others = peersRef.current.filter((p) => p.id !== version.by);
            if (pickLeader(others)?.id === myId) sendCurrent();
          }
          if (order <= 0) return;
          show({ ...rest, turnStartedAtMs: Date.now() - elapsedMs }, version);
          absence.update(rest.players, peersRef.current);
        },
      });
    },
    [myId, absence, show, sendCurrent, receiveWord],
  );

  useOpenGame(() =>
    code && versionRef.current.rev > 0
      ? { place: `party:${code}`, data: { myId, state: stateRef.current, version: versionRef.current } }
      : null,
  );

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
    show(createPartyLobby(), NO_VERSION);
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

  // Часы хода: решает ведущий, остальные только страхуют
  useEffect(() => {
    if (state.phase !== "playing") return;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      const player = activeParty(s);
      if (!player) return;
      const now = Date.now();
      if (now < listenUntilRef.current) return;
      const over = now - s.turnStartedAtMs - turnLimitMs(s);

      const pending = pendingRef.current;
      if (pending && (player.id !== myId || s.words.length !== pending.count)) pendingRef.current = null;
      else if (pending && now - pending.sentAt >= RESEND_MS) {
        pending.sentAt = now;
        connRef.current?.sendWord(myId, pending.word);
      }

      if (isLeader()) {
        const returned = returnParty(s, absence.backFor(0));
        absence.back.clear();
        if (returned !== s) {
          commit(returned);
          return;
        }
        const limit = goneLimit(alivePlayers(s).length);
        const left = absence.goneFor(limit, now);
        if (s.players.some((p) => p.outOrder === null && left.has(p.id))) {
          commit(dropGone(s, left, now));
          return;
        }
        const gone = absence.goneFor(Math.min(limit, LEADER_GRACE_MS), now);
        // Двое и один пропал: ход не заканчиваем, ждём его
        if (gone.has(player.id) && alivePlayers(s).length <= 2) return;
        const late = over >= (player.id === myId ? 0 : LATE_WORD_MS);
        // На его ходу ушедшего ждём меньше: вдруг это обрыв связи
        if (gone.has(player.id) || late) {
          const rest = dropGone(s, gone, now);
          commit(late && rest.phase === "playing" && activeParty(rest)?.id === player.id ? missParty(rest, now) : rest);
        }
      } else if (over >= BACKUP_MS) {
        const rest = peersRef.current.filter((p) => p.id !== leaderRef.current?.id);
        if (pickLeader(rest)?.id === myId) commit(missParty(s, now), true);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [state.phase, myId, absence, commit, isLeader]);

  const start = useCallback(
    (options: PartyOptions, names: Record<string, string>) => {
      const players = shuffled(peersRef.current.filter((p) => !p.spectator)).map((p) => ({
        id: p.id,
        name: names[p.id] ?? p.name,
      }));
      absence.clear();
      commit(
        startParty({
          ...options,
          players,
          letter: pickRandomStartingLetter(options.category),
          gameId: Math.floor(Math.random() * 1_000_000_000) + 1,
          nowMs: Date.now(),
        }),
      );
    },
    [absence, commit],
  );

  const kick = useCallback(
    (id: string) => {
      connRef.current?.kick(id);
      commit(dropGone(stateRef.current, new Set([id]), Date.now()));
    },
    [commit],
  );

  const unkick = useCallback((id: string) => connRef.current?.unkick(id), []);

  /** Вернуть всех к настройкам. */
  const toLobby = useCallback(() => commit(createPartyLobby()), [commit]);

  const submit = useCallback(
    (word: string) => {
      if (isLeader()) {
        receiveWord(myId, word);
        return;
      }
      pendingRef.current = { word, count: stateRef.current.words.length, sentAt: Date.now() };
      connRef.current?.sendWord(myId, word);
    },
    [isLeader, receiveWord, myId],
  );

  const update = useCallback(
    (patch: Partial<Pick<PartyPeer, "name" | "spectator">>) => {
      if (!meRef.current) return;
      const me = { ...meRef.current, ...patch };
      meRef.current = me;
      writeSeat({ game: "party", room: code, id: myId, joinedAt: me.joinedAt, host: me.host, spectator: me.spectator });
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
    open,
    leave,
    kick,
    unkick,
    banned,
    start,
    toLobby,
    submit,
    update,
  };
}
