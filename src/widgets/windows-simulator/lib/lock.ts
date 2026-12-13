const MODIFIER_KEYS = new Set(["Alt", "Shift", "Control", "Meta", "AltGraph"]);

/** Снимает ли нажатие экран блокировки: не автоповтор и не одиночный модификатор. */
export function isUnlockKey(e: { key: string; repeat: boolean }): boolean {
  return !e.repeat && !MODIFIER_KEYS.has(e.key);
}
