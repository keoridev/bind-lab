import { isRealPlayerName } from "./playerName";
import { profileKey } from "./profile";

/** Имя игрока общее для обеих игр: написал один раз — подставится и в «Цепочке», и в «Гонке». */
const NICK_KEYS = [profileKey("bindlab-duel-nick"), profileKey("bindlab-chain-nick-1")];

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
