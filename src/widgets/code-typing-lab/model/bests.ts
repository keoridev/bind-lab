import { profileKey } from "@/shared/lib";
import { z } from "zod";

/** Ключ без смены версии: старые записи `{ cpm, accuracy }` читаются как раньше. */
const STORAGE_KEY = profileKey("bindlab-codelab-bests-v1");

const BestSchema = z.object({
  cpm: z.number().finite().nonnegative().nullable(),
  accuracy: z.number().finite(),
  timeMs: z.number().finite().nonnegative().optional(),
});

const BestsSchema = z.record(z.string(), BestSchema);

export type CodeLabBest = z.infer<typeof BestSchema>;
export type CodeLabBests = z.infer<typeof BestsSchema>;

export function loadBests(): CodeLabBests {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = BestsSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
    // одна битая запись не должна стирать остальные
    const obj: unknown = JSON.parse(raw);
    if (!obj || typeof obj !== "object") return {};
    const out: CodeLabBests = {};
    for (const [id, v] of Object.entries(obj)) {
      const one = BestSchema.safeParse(v);
      if (one.success) out[id] = one.data;
    }
    return out;
  } catch {
    return {};
  }
}

/** Новый результат лучше прежнего: скорость, затем точность, затем время. */
export function isBetter(
  prev: CodeLabBest | undefined,
  next: CodeLabBest,
): boolean {
  if (!prev) return true;
  const a = next.cpm ?? 0;
  const b = prev.cpm ?? 0;
  if (a !== b) return a > b;
  if (next.accuracy !== prev.accuracy) return next.accuracy > prev.accuracy;
  return (next.timeMs ?? Infinity) < (prev.timeMs ?? Infinity);
}

/** Возвращает обновлённые рекорды; пишет в хранилище, только если результат лучше. */
export function saveBest(
  bests: CodeLabBests,
  id: string,
  result: CodeLabBest,
): CodeLabBests {
  if (!isBetter(bests[id], result)) return bests;
  const next = { ...bests, [id]: result };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* хранилище недоступно — рекорд живёт только в сессии */
  }
  return next;
}
