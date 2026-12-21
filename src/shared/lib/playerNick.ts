import { isRealPlayerName } from "./playerName";

/** Имя игрока общее для обеих игр: написал один раз — подставится и в «Цепочке», и в «Гонке». */
const NICK_KEYS = ["bindlab-duel-nick", "bindlab-chain-nick-1"] as const;

/** Сохранённое настоящее имя (не «Игрок 1» и не пустое) или пустая строка. */
export function readSharedNick(): string {
  try {
    for (const key of NICK_KEYS) {
      const saved = (localStorage.getItem(key) ?? "").trim();
      if (isRealPlayerName(saved)) return saved;
    }
  } catch {
    // localStorage недоступен
  }
  return "";
}

export function writeSharedNick(name: string): void {
  try {
    for (const key of NICK_KEYS) localStorage.setItem(key, name);
  } catch {
    // ignore
  }
}
