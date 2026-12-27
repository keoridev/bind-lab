import { useState } from "react";
import { cleanPlayerName, isRealPlayerName, readSharedNick, writeSharedNick } from "@/shared/lib";

export const NAME_FIELD_ID = "class-player-name";

/** Имя одно на все игры: написал один раз, и везде тебя узнают. */
export function usePlayerName() {
  const [name, setName] = useState(() => cleanPlayerName(readSharedNick()));
  const [error, setError] = useState(false);
  return {
    name,
    error,
    change: (value: string) => {
      setName(value);
      setError(false);
      writeSharedNick(cleanPlayerName(value));
    },
    /** Готовое имя. null — его ещё не написали, курсор встаёт в поле. */
    check: (): string | null => {
      if (isRealPlayerName(name)) {
        // Соседняя вкладка могла записать другое имя
        writeSharedNick(cleanPlayerName(name));
        return cleanPlayerName(name);
      }
      setError(true);
      document.getElementById(NAME_FIELD_ID)?.focus();
      return null;
    },
  };
}
