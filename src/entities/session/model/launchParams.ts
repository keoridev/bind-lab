import { TopicKeySchema, type TopicKey } from "@/entities/level";

export interface LaunchParams {
  group: string | null;
  module: TopicKey | null;
  exam: boolean;
}

const GROUP_RE = /^[A-Za-z0-9_-]{1,32}$/;

/** Код группы: латиница, цифры, «-» и «_», до 32 символов. */
export function sanitizeGroupCode(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  return GROUP_RE.test(value) ? value : null;
}

/** Имя ученика: без управляющих символов, до 40 знаков. */
export function sanitizeStudentName(raw: string | null | undefined): string {
  return Array.from(raw ?? "", (ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127 ? " " : ch;
  })
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

/** Разбирает `?group=FE-24&module=windows&exam=1`. Неверные значения игнорируются. */
export function parseLaunchParams(search: string): LaunchParams {
  const params = new URLSearchParams(search);
  const moduleResult = TopicKeySchema.safeParse(params.get("module"));
  const exam = params.get("exam");
  return {
    group: sanitizeGroupCode(params.get("group")),
    module: moduleResult.success ? moduleResult.data : null,
    exam: exam === "1" || exam === "true",
  };
}

/** Собирает ссылку для студентов. */
export function buildLaunchLink(
  origin: string,
  { group, module, exam }: { group: string; module?: TopicKey | null; exam?: boolean }
): string {
  const params = new URLSearchParams({ group });
  if (module) params.set("module", module);
  if (exam) params.set("exam", "1");
  return `${origin}/?${params.toString()}`;
}
