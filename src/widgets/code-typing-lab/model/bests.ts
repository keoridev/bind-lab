import { z } from "zod";

const STORAGE_KEY = "bindlab-codelab-bests-v1";

const BestsSchema = z.record(
  z.string(),
  z.object({ cpm: z.number().finite().nonnegative(), accuracy: z.number() })
);

export type CodeLabBests = z.infer<typeof BestsSchema>;

export function loadBests(): CodeLabBests {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = BestsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** Возвращает обновлённые рекорды; сохраняет, только если результат лучше. */
export function saveBest(
  bests: CodeLabBests,
  id: string,
  result: { cpm: number; accuracy: number }
): CodeLabBests {
  const prev = bests[id];
  if (prev && prev.cpm >= result.cpm) return bests;
  const next = { ...bests, [id]: result };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* хранилище недоступно — рекорд живёт только в сессии */
  }
  return next;
}
