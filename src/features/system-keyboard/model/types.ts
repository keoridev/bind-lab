import { z } from "zod";

/** Состояние модификаторов в момент события. */
export interface SystemModifiers {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  win: boolean;
  capsLock: boolean;
}

/**
 * Нормализованное событие клавиатуры. Одинаковое для системного хука (Tauri, Windows)
 * и для обычных браузерных событий, поэтому логика уровней не знает, откуда оно пришло.
 */
export interface SystemKeyEvent {
  /** `KeyboardEvent.code`: `KeyL`, `ControlLeft`, `MetaLeft`… Не зависит от раскладки. */
  code: string;
  /** Виртуальный код Windows; `null` для браузерных событий. */
  vkCode: number | null;
  scanCode: number | null;
  /** Название клавиши для интерфейса: «Ctrl», «L», «F4». */
  key: string;
  type: "keydown" | "keyup";
  repeat: boolean;
  modifiers: SystemModifiers;
  /** Нажатие перехвачено на уровне Windows и до браузера/ОС не дошло. */
  prevented: boolean;
  timeMs: number;
  source: "system" | "browser";
}

/** Состояние системного перехвата для индикатора. */
export interface CaptureStatus {
  supported: boolean;
  enabled: boolean;
  hookActive: boolean;
  focused: boolean;
  emergencyReleased: boolean;
  lastError: string | null;
}

export const DISABLED_STATUS: CaptureStatus = {
  supported: false,
  enabled: false,
  hookActive: false,
  focused: false,
  emergencyReleased: false,
  lastError: null,
};

// Данные из Rust проверяем: при рассинхронизации версий лучше пропустить событие,
// чем уронить обработчик уровня.
const modifiersSchema = z.object({
  ctrl: z.boolean(),
  alt: z.boolean(),
  shift: z.boolean(),
  win: z.boolean(),
  capsLock: z.boolean(),
});

const keyPayloadSchema = z.object({
  code: z.string(),
  vkCode: z.number(),
  scanCode: z.number(),
  key: z.string(),
  type: z.enum(["keydown", "keyup"]),
  repeat: z.boolean(),
  modifiers: modifiersSchema,
  prevented: z.boolean(),
  timeMs: z.number(),
});

const statusSchema = z.object({
  supported: z.boolean(),
  enabled: z.boolean(),
  hookActive: z.boolean(),
  focused: z.boolean(),
  emergencyReleased: z.boolean(),
  lastError: z.string().nullable(),
});

export function parseKeyPayload(payload: unknown): SystemKeyEvent | null {
  const parsed = keyPayloadSchema.safeParse(payload);
  return parsed.success ? { ...parsed.data, source: "system" } : null;
}

export function parseCaptureStatus(payload: unknown): CaptureStatus | null {
  const parsed = statusSchema.safeParse(payload);
  return parsed.success ? parsed.data : null;
}
