import { supabase } from "@/shared/api";

export interface AdminPlayer {
  name: string;
  points: number;
  wins: number;
  races: number;
}

export interface AdminRace {
  hostId: string;
  raceId: number;
  playedAt: string;
  results: { id: string; name: string; ms: number | null }[];
}

export interface RaceAdminData {
  players: AdminPlayer[];
  races: AdminRace[];
}

/** Функций ещё нет в базе: не запускали SQL из настройки. */
export class SetupNeededError extends Error {}

async function call(fn: string, args: Record<string, unknown>): Promise<unknown> {
  if (!supabase) throw new Error("Supabase не настроен");
  const { data, error } = await supabase.rpc(fn, args);
  if (!error) return data;
  if (error.code === "PGRST202" || error.code === "42883") throw new SetupNeededError(error.message);
  throw new Error(error.message);
}

const rows = (data: unknown) => (Array.isArray(data) ? (data as Record<string, unknown>[]) : []);

export async function fetchRaceAdmin(): Promise<RaceAdminData> {
  const [players, races] = await Promise.all([
    call("race_admin_players", { p_days: 7 }),
    call("race_admin_races", { p_limit: 20 }),
  ]);
  return {
    players: rows(players).map((p) => ({
      name: String(p.player_name ?? ""),
      points: Number(p.points ?? 0),
      wins: Number(p.wins ?? 0),
      races: Number(p.races ?? 0),
    })),
    races: rows(races).map((r) => ({
      hostId: String(r.host_id),
      raceId: Number(r.race_id),
      playedAt: String(r.played_at),
      results: rows(r.results).map((x) => ({
        id: String(x.id ?? ""),
        name: String(x.name ?? ""),
        ms: x.ms === null || x.ms === undefined ? null : Number(x.ms),
      })),
    })),
  };
}

export const renamePlayer = (from: string, to: string) =>
  call("race_admin_rename", { p_from: from, p_to: to });

/** Меняет имя только в одной гонке: так разделяют тёзок. */
export const renameInRace = (race: AdminRace, playerId: string, to: string) =>
  call("race_admin_rename_one", {
    p_host: race.hostId,
    p_race: race.raceId,
    p_player: playerId,
    p_to: to,
  });

export const deletePlayer = (name: string) => call("race_admin_delete_player", { p_name: name });

export const deleteRace = (race: AdminRace) =>
  call("race_admin_delete_race", { p_host: race.hostId, p_race: race.raceId });
