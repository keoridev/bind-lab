import { z } from "zod";
import { ALL_LEVELS, LEVELS_BY_TOPIC } from "./levels";
import type { TopicLevel } from "./schema";

/**
 * Уровни из админки (таблица Supabase `level_content`).
 * Правка встроенного уровня подменяет его тексты, новый уровень добавляется в конец темы
 * (в «Почини код» — в конец своего этапа). Работает поверх встроенных данных:
 * если базы нет или она недоступна, приложение остаётся с уровнями из кода.
 */

export const EDITABLE_TOPICS = ["notepad", "fixcode"] as const;
export type EditableTopic = (typeof EDITABLE_TOPICS)[number];

/** Префикс id уровней, созданных в админке: так их прогресс не теряется при загрузке. */
const CUSTOM_PREFIX: Record<EditableTopic, string> = { notepad: "np_c_", fixcode: "fc_c_" };

export function isCustomLevelId(id: string): boolean {
  return id.startsWith(CUSTOM_PREFIX.notepad) || id.startsWith(CUSTOM_PREFIX.fixcode);
}

export function makeCustomLevelId(topic: EditableTopic): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${CUSTOM_PREFIX[topic]}${Date.now().toString(36)}${rand}`;
}

/** Уровень «правки текста» в Блокноте: курсор в start отмечен «|». */
export const NotepadDrillSchema = z.object({
  source: z.string().min(1),
  start: z.string().refine((s) => s.split("|").length === 2, "В стартовом тексте нужен ровно один «|» — там будет курсор"),
  expected: z.string(),
  looseSpaces: z.boolean().optional(),
});
export type NotepadDrill = z.infer<typeof NotepadDrillSchema>;

export const LevelContentDataSchema = z.object({
  title: z.string().trim().min(1, "Нужно название"),
  desc: z.string().trim().min(1, "Нужно описание"),
  life: z.string().trim().min(1, "Нужно «зачем это нужно»"),
  comboLabel: z.string().trim().min(1, "Нужна подпись комбинации"),
  steps: z.array(z.string().trim().min(1)).min(1, "Нужен хотя бы один шаг").max(5, "Не больше 5 шагов"),
  stageLabel: z.string().trim().min(1).optional(),
  /** Только для Блокнота */
  drill: NotepadDrillSchema.optional(),
  /** Только для «Почини код»: задача целиком; проверяет виджет своей схемой */
  fixcode: z.record(z.string(), z.unknown()).optional(),
});
export type LevelContentData = z.infer<typeof LevelContentDataSchema>;

export const LevelContentRowSchema = z.object({
  id: z.string().min(1),
  topic: z.enum(EDITABLE_TOPICS),
  position: z.number().int(),
  is_custom: z.boolean(),
  data: LevelContentDataSchema,
  updated_at: z.string().optional(),
});
export type LevelContentRow = z.infer<typeof LevelContentRowSchema>;

const CACHE_KEY = "bindlab-level-content-v1";

/** Исходные тексты встроенных уровней — чтобы снятая правка вернула всё как было. */
const BASE = new Map<string, TopicLevel>(
  ALL_LEVELS.filter((l) => (EDITABLE_TOPICS as readonly string[]).includes(l.topic)).map((l) => [l.id, { ...l }]),
);
const BASE_ORDER: Record<EditableTopic, string[]> = {
  notepad: LEVELS_BY_TOPIC.notepad.map((l) => l.id),
  fixcode: LEVELS_BY_TOPIC.fixcode.map((l) => l.id),
};

const TOPIC_SEQUENCE = [...new Set(ALL_LEVELS.map((l) => l.topic))];

let rowsById = new Map<string, LevelContentRow>();
let version = 0;
const listeners = new Set<() => void>();

export function isBuiltInLevel(id: string): boolean {
  return BASE.has(id);
}

/** Исходная (встроенная) версия уровня — для кнопки «Вернуть как было». */
export function getBaseLevel(id: string): TopicLevel | undefined {
  return BASE.get(id);
}

export function getLevelContentRow(id: string): LevelContentRow | undefined {
  return rowsById.get(id);
}

export function getLevelContentRows(): LevelContentRow[] {
  return [...rowsById.values()];
}

/** Данные «правки текста» из админки (null — у уровня их нет). */
export function getNotepadDrillOverride(id: string): NotepadDrill | null {
  return rowsById.get(id)?.data.drill ?? null;
}

/** Сырые данные задачи «Почини код» из админки. */
export function getFixcodeOverride(id: string): Record<string, unknown> | null {
  return rowsById.get(id)?.data.fixcode ?? null;
}

export function getLevelContentVersion(): number {
  return version;
}

export function subscribeLevelContent(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function toLevel(row: LevelContentRow, base: TopicLevel | undefined, order: number): TopicLevel {
  const d = row.data;
  return {
    ...(base ?? {
      id: row.id,
      topic: row.topic,
      keys: [{ id: row.topic === "fixcode" ? "code" : "sep", label: d.comboLabel, isText: row.topic === "notepad" }],
    }),
    order,
    title: d.title,
    desc: d.desc,
    life: d.life,
    comboLabel: d.comboLabel,
    steps: d.steps,
    ...(d.stageLabel ? { stageLabel: d.stageLabel } : {}),
    ...(base && row.topic === "fixcode" ? { keys: [{ id: "code", label: d.comboLabel }] } : {}),
  };
}

/** Собирает список уровней темы: встроенные (с правками) + новые. */
function buildTopic(topic: EditableTopic): TopicLevel[] {
  const list: { id: string; base?: TopicLevel; row?: LevelContentRow }[] = BASE_ORDER[topic].map((id) => ({
    id,
    base: BASE.get(id),
    row: rowsById.get(id),
  }));
  const customs = [...rowsById.values()]
    .filter((r) => r.topic === topic && r.is_custom && !BASE.has(r.id))
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));

  for (const row of customs) {
    const stage = row.data.stageLabel;
    let at = list.length;
    if (topic === "fixcode" && stage) {
      // Встаём в конец своего этапа, чтобы сайдбар не разбил этап на две группы
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        const s = e.row?.data.stageLabel ?? e.base?.stageLabel;
        if (s === stage) {
          at = i + 1;
          break;
        }
      }
    }
    list.splice(at, 0, { id: row.id, row });
  }

  return list.map((e, i) =>
    e.row ? toLevel(e.row, e.base, i + 1) : { ...(e.base as TopicLevel), order: i + 1 },
  );
}

/** Замена содержимого массива на месте: на него ссылаются по всему приложению. */
function replaceInPlace<T>(target: T[], next: T[]) {
  target.length = 0;
  target.push(...next);
}

function parseRows(raw: unknown): LevelContentRow[] {
  if (!Array.isArray(raw)) return [];
  const out: LevelContentRow[] = [];
  for (const item of raw) {
    const parsed = LevelContentRowSchema.safeParse(item);
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}

/** Применяет строки из базы (или кэша). Возвращает true, если что-то поменялось. */
export function applyLevelContent(raw: unknown): boolean {
  const rows = parseRows(raw);
  const nextKey = JSON.stringify(rows.map((r) => [r.id, r.updated_at ?? "", r.position, r.data]).sort());
  const prevKey = JSON.stringify(
    [...rowsById.values()].map((r) => [r.id, r.updated_at ?? "", r.position, r.data]).sort(),
  );
  if (nextKey === prevKey) return false;

  rowsById = new Map(rows.map((r) => [r.id, r]));
  const notepad = buildTopic("notepad");
  const fixcode = buildTopic("fixcode");
  replaceInPlace(LEVELS_BY_TOPIC.notepad, notepad);
  replaceInPlace(LEVELS_BY_TOPIC.fixcode, fixcode);
  replaceInPlace(ALL_LEVELS, TOPIC_SEQUENCE.flatMap((t) => LEVELS_BY_TOPIC[t]));

  version += 1;
  for (const fn of listeners) fn();
  return true;
}

export function cacheLevelContent(raw: unknown): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(raw));
  } catch {
    /* хранилище недоступно */
  }
}

function readCache(): unknown {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// Применяем кэш сразу при загрузке модуля — до восстановления прогресса из хранилища,
// иначе сохранённый номер нового уровня обрезался бы до длины встроенного списка.
if (typeof localStorage !== "undefined") applyLevelContent(readCache());
