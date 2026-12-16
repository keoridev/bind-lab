import { create } from "zustand";
import { DISABLED_STATUS, type CaptureStatus, type SystemKeyEvent } from "./types";

interface SystemKeyboardState {
  status: CaptureStatus;
  /** Последнее событие — для индикатора и отладки у преподавателя. */
  lastEvent: SystemKeyEvent | null;
  pending: boolean;
  setStatus: (status: CaptureStatus) => void;
  setLastEvent: (event: SystemKeyEvent) => void;
  setPending: (pending: boolean) => void;
}

/**
 * Состояние режима намеренно НЕ сохраняется между запусками: при каждом старте
 * перехват выключен, пока пользователь не включит его сам.
 */
export const useSystemKeyboardStore = create<SystemKeyboardState>((set) => ({
  status: DISABLED_STATUS,
  lastEvent: null,
  pending: false,
  setStatus: (status) => set({ status }),
  setLastEvent: (lastEvent) => set({ lastEvent }),
  setPending: (pending) => set({ pending }),
}));
