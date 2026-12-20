import { useSyncExternalStore } from "react";
import { getLevelContentVersion, subscribeLevelContent } from "./content";

/** Номер версии уровней из админки: меняется, когда пришли новые правки. */
export function useLevelContentVersion(): number {
  return useSyncExternalStore(subscribeLevelContent, getLevelContentVersion, getLevelContentVersion);
}
