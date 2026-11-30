import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { TopicLevel } from "@/entities/level";
import { soundSynth } from "@/shared/lib";

interface UseKeyboardEngineOptions {
  currentLevel?: TopicLevel;
  winStickyActive?: boolean;
  onContextMenuBlocked?: () => void;
  onFullscreenChange?: (active: boolean) => void;
}

const MODIFIER_IDS = new Set(["ctrl", "shift", "alt", "meta"]);

export function isTokenPressed(
  tokenId: string,
  pressedCodes: Set<string>,
  winStickyActive = false
): boolean {
  if (tokenId === "ctrl") {
    return (
      pressedCodes.has("ControlLeft") || pressedCodes.has("ControlRight")
    );
  }
  if (tokenId === "shift") {
    return pressedCodes.has("ShiftLeft") || pressedCodes.has("ShiftRight");
  }
  if (tokenId === "alt") {
    return pressedCodes.has("AltLeft") || pressedCodes.has("AltRight");
  }
  if (tokenId === "meta") {
    return (
      winStickyActive ||
      pressedCodes.has("MetaLeft") ||
      pressedCodes.has("MetaRight")
    );
  }
  return pressedCodes.has(tokenId);
}

export function useKeyboardEngine({
  currentLevel,
  winStickyActive = false,
  onContextMenuBlocked,
  onFullscreenChange,
}: UseKeyboardEngineOptions = {}) {
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const lastHintTimeRef = useRef(0);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.repeat) {
        const isModifier =
          event.key === "Control" ||
          event.key === "Shift" ||
          event.key === "Alt" ||
          event.key === "Meta";
        soundSynth.playKeyClick(isModifier);

        // Подсказка, если ученик нажал целевую клавишу без зажатого модификатора
        if (!isModifier && currentLevel) {
          const modifierTokens = currentLevel.keys.filter(
            (k) => !k.isText && MODIFIER_IDS.has(k.id)
          );
          const targetTokens = currentLevel.keys.filter(
            (k) => !k.isText && !MODIFIER_IDS.has(k.id)
          );

          const isTargetKey = targetTokens.some((t) => t.id === event.code);
          const isTypingSpaceInNp1 =
            currentLevel.id === "np1" && event.code === "Space";

          if (
            modifierTokens.length > 0 &&
            isTargetKey &&
            !isTypingSpaceInNp1
          ) {
            const anyModHeld =
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey ||
              event.metaKey ||
              winStickyActive;

            if (!anyModHeld) {
              const now = Date.now();
              if (now - lastHintTimeRef.current > 1800) {
                lastHintTimeRef.current = now;
                const modLabel = modifierTokens[0].label;
                toast.info(
                  `Сначала зажми ${modLabel} и держи её, не отпуская, затем нажми вторую клавишу`,
                  { duration: 2600 }
                );
              }
            }
          }
        }
      }

      setPressedCodes((prev) => {
        if (prev.has(event.code)) return prev;
        const next = new Set(prev);
        next.add(event.code);
        return next;
      });
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      setPressedCodes((prev) => {
        if (!prev.has(event.code)) return prev;
        const next = new Set(prev);
        next.delete(event.code);
        return next;
      });
    };

    const handleBlur = () => {
      setPressedCodes(new Set());
    };

    const handleFullscreenChange = () => {
      onFullscreenChange?.(Boolean(document.fullscreenElement));
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, [currentLevel, winStickyActive, onFullscreenChange]);

  const blockContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      toast.error("Контекстное меню отключено", {
        description: "Используй клавиатуру вместо правой кнопки мыши.",
        duration: 2100,
      });
      onContextMenuBlocked?.();
    },
    [onContextMenuBlocked]
  );

  const toggleFullIntercept = useCallback(async () => {
    const nav = navigator as Navigator & {
      keyboard?: {
        lock?: (keyCodes?: string[]) => Promise<void>;
        unlock?: () => void;
      };
    };

    if (!document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen();
        if (nav.keyboard && typeof nav.keyboard.lock === "function") {
          try {
            await nav.keyboard.lock([
              "Escape",
              "Tab",
              "KeyT",
              "KeyW",
              "KeyN",
              "KeyR",
              "KeyL",
            ]);
          } catch {
            // Игнорируем, если браузер не поддерживает Keyboard Lock API
          }
        }
      } catch {
        toast.error("Браузер не разрешил полноэкранный режим");
      }
    } else {
      try {
        if (nav.keyboard && typeof nav.keyboard.unlock === "function") {
          nav.keyboard.unlock();
        }
        await document.exitFullscreen();
      } catch {
        // Игнорируем ошибку выхода
      }
    }
  }, []);

  return {
    pressedCodes,
    blockContextMenu,
    toggleFullIntercept,
  };
}
