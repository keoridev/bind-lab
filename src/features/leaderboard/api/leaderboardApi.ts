import { TopicKeySchema, type TopicKey } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { supabase } from "@/shared/api";
import { activeProfile } from "@/shared/lib";
import { computeOwnScores, type LeaderboardEntry } from "../model/leaderboard";

const TABLE = "leaderboard";
const NAME_KEY = "bindlab-leaderboard-name";

export function readSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* приватный режим */
  }
}

/** Отправляет свой счёт по всем вкладкам. Без имени ничего не отправляет: в рейтинг попадают только по желанию. */
export async function pushOwnScores(userId: string, name = readSavedName()): Promise<void> {
  if (!supabase || !name || activeProfile()) return;
  const { completedLevelIds, topicElapsedMs, levelRecords } = useSessionStore.getState();
  const now = new Date().toISOString();
  const rows = computeOwnScores(completedLevelIds, topicElapsedMs, levelRecords).map((s) => ({
    user_id: userId,
    topic: s.topic,
    display_name: name,
    levels: s.levels,
    time_ms: s.timeMs,
    updated_at: now,
  }));
  if (rows.length === 0) return;
  const { error } = await supabase.from(TABLE).upsert(rows, { onConflict: "user_id,topic" });
  if (error) throw error;
}

/** Лучшие игроки вкладки: больше уровней, при равенстве — меньше времени. */
export async function fetchTopicLeaderboard(topic: TopicKey, limit = 50): Promise<LeaderboardEntry[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select("user_id, topic, display_name, levels, time_ms")
    .eq("topic", topic)
    .gt("levels", 0)
    .order("levels", { ascending: false })
    .order("time_ms", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).flatMap((row) => {
    const parsed = TopicKeySchema.safeParse(row.topic);
    if (!parsed.success) return [];
    return [
      {
        userId: String(row.user_id),
        topic: parsed.data,
        name: String(row.display_name ?? "Игрок"),
        levels: Number(row.levels ?? 0),
        timeMs: Number(row.time_ms ?? 0),
      },
    ];
  });
}
