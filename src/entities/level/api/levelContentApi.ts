import { isSupabaseConfigured, supabase } from "@/shared/api";
import {
  applyLevelContent,
  cacheLevelContent,
  type EditableTopic,
  type LevelContentData,
  type LevelContentRow,
} from "../model/content";

const TABLE = "level_content";
const COLUMNS = "id, topic, position, is_custom, data, updated_at";

/** Загружает уровни из админки и применяет их. Без Supabase тихо ничего не делает. */
export async function refreshLevelContent(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { data, error } = await supabase.from(TABLE).select(COLUMNS);
  if (error || !data) return; // таблицы ещё нет или нет сети — остаёмся на кэше
  cacheLevelContent(data);
  applyLevelContent(data);
}

/** offline — база не ответила, и про права ничего не известно. */
export type AdminAccess = "yes" | "no" | "offline";

export async function checkAdminAccess(userId: string): Promise<AdminAccess> {
  if (!supabase) return "no";
  const { data, error } = await supabase.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (!error) return data ? "yes" : "no";
  // Таблицы ещё нет — базу не настраивали
  return error.code === "PGRST205" || error.code === "42P01" ? "no" : "offline";
}

export async function isCurrentUserAdmin(userId: string): Promise<boolean> {
  return (await checkAdminAccess(userId)) === "yes";
}

export async function saveLevelContent(row: {
  id: string;
  topic: EditableTopic;
  position: number;
  is_custom: boolean;
  data: LevelContentData;
}): Promise<string | null> {
  if (!supabase) return "Supabase не настроен";
  const { error } = await supabase
    .from(TABLE)
    .upsert({ ...row, updated_at: new Date().toISOString() } satisfies Omit<LevelContentRow, "updated_at"> & {
      updated_at: string;
    });
  if (error) return error.message;
  await refreshLevelContent();
  return null;
}

/** Удаляет запись: правка встроенного уровня откатывается, новый уровень исчезает. */
export async function deleteLevelContent(id: string): Promise<string | null> {
  if (!supabase) return "Supabase не настроен";
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) return error.message;
  await refreshLevelContent();
  return null;
}
