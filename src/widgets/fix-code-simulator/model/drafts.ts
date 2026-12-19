import { z } from "zod";
import type { CodeState } from "./types";

/** Черновики кода: ученик вернулся к задаче — код на месте. Хранится отдельно от прогресса. */
import { FIXCODE_DRAFTS_STORAGE_KEY } from "@/shared/config";
export const DRAFTS_STORAGE_KEY = FIXCODE_DRAFTS_STORAGE_KEY;
export const BOXES_PREF_KEY = "bindlab-fixcode-boxes";

const DraftsSchema = z.record(
  z.string(),
  z.object({ html: z.string(), css: z.string() })
);

type Drafts = z.infer<typeof DraftsSchema>;

function readAll(): Drafts {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = DraftsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function writeAll(drafts: Drafts): void {
  try {
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // хранилище недоступно — черновик просто не сохранится
  }
}

export function loadDraft(levelId: string): CodeState | null {
  return readAll()[levelId] ?? null;
}

export function saveDraft(levelId: string, code: CodeState): void {
  writeAll({ ...readAll(), [levelId]: code });
}

export function clearDraft(levelId: string): void {
  const all = readAll();
  if (!(levelId in all)) return;
  delete all[levelId];
  writeAll(all);
}

export function readBoxesPref(): boolean {
  try {
    return localStorage.getItem(BOXES_PREF_KEY) === "on";
  } catch {
    return false;
  }
}

export function writeBoxesPref(on: boolean): void {
  try {
    localStorage.setItem(BOXES_PREF_KEY, on ? "on" : "off");
  } catch {
    // ignore
  }
}
