/**
 * Приводит адрес проекта к корню: https://xxxx.supabase.co
 * Лишнее убирает: пробелы, кавычки, хвост вроде /rest/v1 (его показывает раздел Data API).
 */
export function normalizeSupabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  const v = raw.trim().replace(/^["']|["']$/g, "");
  const m = v.match(/^(https:\/\/[a-z0-9-]+\.supabase\.(?:co|in|red))(?:\/.*)?$/i);
  return m ? m[1] : v;
}
