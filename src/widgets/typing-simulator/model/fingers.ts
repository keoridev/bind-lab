import type { ExpectedKeyHint, FingerId } from "./typingData";

/** Ключ localStorage для переключателя «Зоны пальцев». */
export const FINGER_ZONE_STORAGE_KEY = "bindlab-finger-zones";

const SHIFT_FINGER: Record<"ShiftLeft" | "ShiftRight", FingerId> = {
  ShiftLeft: "lp",
  ShiftRight: "rp",
};

/**
 * Какие пальцы подсветить для следующей клавиши.
 * Для заглавной буквы первым идёт мизинец, который держит Shift, затем палец буквы.
 */
export function getActiveFingers(hint: ExpectedKeyHint | null): FingerId[] {
  if (!hint) return [];
  if (hint.needsShift && hint.shiftCode) {
    return [SHIFT_FINGER[hint.shiftCode], hint.finger];
  }
  return [hint.finger];
}
