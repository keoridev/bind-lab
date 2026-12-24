import { supabase } from "@/shared/api";
import { SetupNeededError } from "./raceAdminApi";

export interface AdminStudent {
  id: string;
  name: string;
  progress: unknown;
  updatedAt: string | null;
}

export interface AdminClass {
  id: string;
  name: string;
  code: string;
  students: AdminStudent[];
}

/** Такое имя в классе уже есть. */
export class NameTakenError extends Error {}

interface DbError {
  code?: string;
  message: string;
}

function check(error: DbError | null): void {
  if (!error) return;
  if (error.code === "PGRST205" || error.code === "42P01") throw new SetupNeededError(error.message);
  if (error.code === "23505") throw new NameTakenError(error.message);
  throw new Error(error.message);
}

function db() {
  if (!supabase) throw new Error("Supabase не настроен");
  return supabase;
}

export async function fetchClasses(): Promise<AdminClass[]> {
  const [classes, students] = await Promise.all([
    db().from("classes").select("id, name, code").order("created_at"),
    db().from("students").select("id, class_id, name, progress, updated_at").order("name"),
  ]);
  check(classes.error);
  check(students.error);
  return (classes.data ?? []).map((c) => ({
    id: String(c.id),
    name: String(c.name),
    code: String(c.code),
    students: (students.data ?? [])
      .filter((s) => s.class_id === c.id)
      .map((s) => ({
        id: String(s.id),
        name: String(s.name),
        progress: s.progress as unknown,
        updatedAt: (s.updated_at as string | null) ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "ru")),
  }));
}

function randomCode(): string {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return String(n % 100_000_000).padStart(8, "0");
}

/** Повторяет, если код случайно уже занят. */
async function withFreeCode(save: (code: string) => PromiseLike<{ error: DbError | null }>) {
  for (let attempt = 0; ; attempt += 1) {
    const { error } = await save(randomCode());
    if (error?.code === "23505" && attempt < 4) continue;
    return check(error);
  }
}

export const createClass = (name: string) =>
  withFreeCode((code) => db().from("classes").insert({ name, code }));

export const changeCode = (id: string) =>
  withFreeCode((code) => db().from("classes").update({ code }).eq("id", id));

export async function deleteClass(id: string): Promise<void> {
  check((await db().from("classes").delete().eq("id", id)).error);
}

export async function addStudents(classId: string, names: readonly string[]): Promise<void> {
  check((await db().from("students").insert(names.map((name) => ({ class_id: classId, name })))).error);
}

export async function renameStudent(id: string, name: string): Promise<void> {
  check((await db().from("students").update({ name }).eq("id", id)).error);
}

export async function deleteStudent(id: string): Promise<void> {
  check((await db().from("students").delete().eq("id", id)).error);
}
