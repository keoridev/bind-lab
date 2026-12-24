import { supabase } from "@/shared/api";

export const CLASS_CODE_LENGTH = 8;

export interface ClassInfo {
  code: string;
  name: string;
  students: { id: string; name: string }[];
}

export const cleanClassCode = (raw: string) => raw.replace(/\D/g, "").slice(0, CLASS_CODE_LENGTH);
export const formatClassCode = (code: string) => code.replace(/(\d{4})(?=\d)/, "$1 ");

async function call(fn: string, args: Record<string, unknown>): Promise<unknown> {
  if (!supabase) throw new Error("Supabase не настроен");
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

/** Имена класса по коду. null — такого кода нет. */
export async function openClass(code: string): Promise<ClassInfo | null> {
  const data = (await call("class_open", { p_code: code })) as {
    name?: unknown;
    students?: { id: unknown; name: unknown }[];
  } | null;
  if (!data) return null;
  return {
    code,
    name: String(data.name ?? ""),
    students: (data.students ?? []).map((s) => ({ id: String(s.id), name: String(s.name) })),
  };
}

/** null — ученика в классе больше нет. */
export async function loadStudent(
  code: string,
  studentId: string
): Promise<{ name: string; progress: unknown } | null> {
  const data = await call("student_load", { p_code: code, p_student: studentId });
  return data as { name: string; progress: unknown } | null;
}

export async function saveStudent(
  code: string,
  studentId: string,
  progress: object,
  reset: boolean
): Promise<void> {
  await call("student_save", {
    p_code: code,
    p_student: studentId,
    p_progress: progress,
    p_reset: reset,
  });
}
