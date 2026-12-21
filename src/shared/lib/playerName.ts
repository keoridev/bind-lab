/** Имена-заглушки, которые никого не опознают: в онлайн-комнате просим ввести настоящее. */
const PLACEHOLDER_NAMES = new Set(["игрок", "игрок 1", "игрок 2", "player", "player 1", "player 2"]);

export const PLAYER_NAME_MAX = 18;

/** Имя без лишних пробелов и не длиннее PLAYER_NAME_MAX. */
export function cleanPlayerName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, PLAYER_NAME_MAX);
}

/** Настоящее имя: не пустое и не «Игрок». Для онлайн-комнат оно обязательно. */
export function isRealPlayerName(raw: string): boolean {
  const name = cleanPlayerName(raw);
  return name.length >= 2 && !PLACEHOLDER_NAMES.has(name.toLowerCase());
}

/**
 * Одинаковые имена в комнате («Маша», «Маша») различаем номерами: «Маша», «Маша 2».
 * Порядок нумерации берётся по id, поэтому у всех в комнате он одинаковый.
 */
export function dedupePlayerNames(players: readonly { id: string; name: string }[]): Record<string, string> {
  const sorted = [...players].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const seen = new Map<string, number>();
  const out: Record<string, string> = {};
  for (const p of sorted) {
    const key = p.name.trim().toLowerCase();
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    out[p.id] = n === 1 ? p.name : `${p.name} ${n}`;
  }
  return out;
}
