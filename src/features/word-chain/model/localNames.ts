/** За одним компьютером: первый игрок — это «Твоё имя», остальные хранятся здесь. */
export const LOCAL_MAX_PLAYERS = 8;

const KEY = "bindlab-chain-names";
/** Раньше запоминался только второй игрок. */
const OLD_KEY = "bindlab-chain-nick-2";
const NAME_MAX = 18;

export const defaultLocalName = (index: number): string => `Игрок ${index + 2}`;

export function readLocalNames(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    const names = Array.isArray(raw) ? raw.filter((n): n is string => typeof n === "string") : [];
    if (names.length > 0) return names.slice(0, LOCAL_MAX_PLAYERS - 1).map((n) => n.slice(0, NAME_MAX));
    return [localStorage.getItem(OLD_KEY) || defaultLocalName(0)];
  } catch {
    return [defaultLocalName(0)];
  }
}

export function saveLocalNames(names: readonly string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(names));
  } catch {
    // запомним в следующий раз
  }
}
