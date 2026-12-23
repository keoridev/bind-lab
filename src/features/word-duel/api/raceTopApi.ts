import { supabase } from "@/shared/api";
import type { RaceRecord, TopView } from "../model/raceHistory";

/** Записывает гонку в общий топ. Права проверяет база: писать может только учитель. */
export async function pushRace(race: RaceRecord): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from("race_results").upsert(
    race.results.map((r) => ({
      race_id: race.id,
      player_id: r.id,
      player_name: r.name.trim().slice(0, 24) || "Игрок",
      finished_ms: r.finishedMs === null ? null : Math.max(1, Math.round(r.finishedMs)),
      wpm: Math.min(1000, Math.max(0, Math.round(r.wpm))),
      accuracy: Math.min(100, Math.max(0, Math.round(r.accuracy))),
      played_at: new Date(race.at).toISOString(),
    })),
    { onConflict: "host_id,race_id,player_id" }
  );
  if (error) throw error;
}

/** Общий топ-3 за неделю и место игрока. null — общего топа нет (нет сети или таблицы). */
export async function fetchSharedTop(myName: string): Promise<TopView | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("race_top", { p_name: myName });
  if (error || !Array.isArray(data)) return null;
  const rows = (data as Record<string, unknown>[]).map((r) => ({
    place: Number(r.place),
    name: String(r.player_name ?? "Игрок"),
    points: Number(r.points ?? 0),
    wins: Number(r.wins ?? 0),
  }));
  const key = myName.trim().toLowerCase();
  const mine = key ? rows.find((r) => r.name.trim().toLowerCase() === key) : undefined;
  return {
    top: rows
      .filter((r) => r.place <= 3)
      .map(({ name, points, wins }) => ({ name, points, wins })),
    me: mine ? { place: mine.place, points: mine.points } : null,
  };
}
