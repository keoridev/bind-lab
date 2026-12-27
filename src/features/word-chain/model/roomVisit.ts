import { pickLeader } from "@/features/word-duel";

interface Visitor {
  id: string;
  joinedAt?: number;
  host?: boolean;
  /** Свой у каждого входа: после F5 игрок тот же, но партию он уже не помнит. */
  visit?: number;
}

export const visitKey = (p: Visitor): string => `${p.id}:${p.visit ?? 0}`;

/**
 * В комнату вошли новые. Возвращает того одного, кто расскажет им, что происходит:
 * если отвечать будут все, в классе из тридцати человек это сотни сообщений разом.
 */
export function pickTeller<T extends Visitor>(before: ReadonlySet<string>, present: readonly T[]): T | null {
  const known = present.filter((p) => before.has(visitKey(p)));
  return known.length < present.length ? pickLeader(known) : null;
}
