import type { CaptureStatus } from "./types";

export type CaptureTone = "off" | "active" | "waiting" | "error";

export interface CaptureDescription {
  tone: CaptureTone;
  /** Коротко, для переключателя: «ВКЛ», «ВЫКЛ». */
  switchLabel: string;
  /** Строка индикатора. */
  label: string;
  /** Подробность для подсказки. */
  hint: string;
}

export const EMERGENCY_HINT = "Выйти в любой момент: удерживайте Esc 1 секунду или нажмите «Выключить».";

/** Текст и цвет индикатора по статусу из Rust. */
export function describeCapture(status: CaptureStatus): CaptureDescription {
  if (!status.supported) {
    return {
      tone: "off",
      switchLabel: "ВЫКЛ",
      label: "Недоступен",
      hint: "Системный перехват работает только в настольной версии для Windows.",
    };
  }
  if (status.lastError) {
    return {
      tone: "error",
      switchLabel: "ВЫКЛ",
      label: "Ошибка",
      hint: status.lastError,
    };
  }
  if (!status.enabled) {
    return {
      tone: "off",
      switchLabel: "ВЫКЛ",
      label: status.emergencyReleased ? "Выключен через Esc" : "Выключен",
      hint: "Win, Alt + Tab и Alt + F4 уходят в Windows. Включите, чтобы отрабатывать их в тренажёре.",
    };
  }
  if (!status.hookActive) {
    return {
      tone: "error",
      switchLabel: "ВКЛ",
      label: "Хук не активен",
      hint: "Режим включён, но Windows не подтвердила установку хука. Выключите и включите снова.",
    };
  }
  if (!status.focused) {
    return {
      tone: "waiting",
      switchLabel: "ВКЛ",
      label: "Окно не в фокусе",
      hint: "Пока BindLab не на переднем плане, клавиши свободно идут другим программам.",
    };
  }
  return {
    tone: "active",
    switchLabel: "ВКЛ",
    label: "Активен",
    hint: `Win- и Alt-сочетания остаются в тренажёре. ${EMERGENCY_HINT}`,
  };
}
