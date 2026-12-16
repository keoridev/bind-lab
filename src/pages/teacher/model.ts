import { LEVELS_BY_TOPIC, TOPIC_ORDER, type TopicKey } from "@/entities/level";

export interface StudentRow {
  name: string;
  modules: Partial<Record<TopicKey, { score: number; accuracy: number }>>;
  done: number;
  accuracy: number;
  mistakes: { combo: string; title: string; count: number }[];
  updatedAt: string | null;
}

interface RawRow {
  student_name: string;
  module: string;
  score: number;
  accuracy: number;
  mistakes_json: { combo: string; title: string; count: number }[];
  updated_at?: string | null;
}

/** Сводит строки «ученик × модуль» в одну строку на ученика. */
export function groupByStudent(rows: RawRow[]): StudentRow[] {
  const map = new Map<string, StudentRow>();
  for (const row of rows) {
    if (!(TOPIC_ORDER as string[]).includes(row.module)) continue;
    const topic = row.module as TopicKey;
    const student = map.get(row.student_name) ?? {
      name: row.student_name,
      modules: {},
      done: 0,
      accuracy: 100,
      mistakes: [],
      updatedAt: null,
    };
    student.modules[topic] = {
      score: Math.min(row.score, LEVELS_BY_TOPIC[topic].length),
      accuracy: row.accuracy,
    };
    student.mistakes.push(...row.mistakes_json);
    if (row.updated_at && (!student.updatedAt || row.updated_at > student.updatedAt)) {
      student.updatedAt = row.updated_at;
    }
    map.set(row.student_name, student);
  }
  for (const student of map.values()) {
    const entries = Object.values(student.modules);
    student.done = entries.reduce((sum, m) => sum + m.score, 0);
    student.accuracy = entries.length
      ? Math.round(entries.reduce((sum, m) => sum + m.accuracy, 0) / entries.length)
      : 100;
    student.mistakes.sort((a, b) => b.count - a.count);
  }
  return [...map.values()].sort(
    (a, b) => b.done - a.done || b.accuracy - a.accuracy || a.name.localeCompare(b.name)
  );
}
