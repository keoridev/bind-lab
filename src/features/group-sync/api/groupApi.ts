import { z } from "zod";

const TABLE = "group_results";

export const GroupResultRowSchema = z.object({
  group_code: z.string(),
  student_name: z.string(),
  module: z.string(),
  score: z.number(),
  accuracy: z.number(),
  mistakes_json: z
    .array(
      z.object({ combo: z.string(), title: z.string(), count: z.number() })
    )
    .nullable()
    .transform((v) => v ?? []),
  updated_at: z.string().nullish(),
});

export type GroupResultRow = z.infer<typeof GroupResultRowSchema>;
export type GroupResultInput = Omit<GroupResultRow, "updated_at">;

function config() {
  const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, "");
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export function isGroupSyncConfigured(): boolean {
  return config() !== null;
}

function headers(key: string): Record<string, string> {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

/** Записывает или обновляет результат ученика по модулю (одна строка на группа+ученик+модуль). */
export async function upsertGroupResult(row: GroupResultInput): Promise<void> {
  const cfg = config();
  if (!cfg) return;
  const res = await fetch(
    `${cfg.url}/rest/v1/${TABLE}?on_conflict=group_code,student_name,module`,
    {
      method: "POST",
      headers: {
        ...headers(cfg.key),
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
    }
  );
  if (!res.ok) throw new Error(`Supabase: ${res.status}`);
}

export async function fetchGroupResults(
  groupCode: string,
  signal?: AbortSignal
): Promise<GroupResultRow[]> {
  const cfg = config();
  if (!cfg) return [];
  const query = new URLSearchParams({
    group_code: `eq.${groupCode}`,
    select: "*",
    order: "updated_at.desc",
    limit: "1000",
  });
  const res = await fetch(`${cfg.url}/rest/v1/${TABLE}?${query}`, {
    headers: headers(cfg.key),
    signal,
  });
  if (!res.ok) throw new Error(`Supabase: ${res.status}`);
  return z.array(GroupResultRowSchema).parse(await res.json());
}
