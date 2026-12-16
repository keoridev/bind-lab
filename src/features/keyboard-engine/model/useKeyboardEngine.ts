import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { enterCaptureMode, exitCaptureMode } from "./captureMode";
import type { TopicLevel } from "@/entities/level";
import { useSessionStore, type VirtualModifiers } from "@/entities/session";
import { soundSynth } from "@/shared/lib";

interface UseKeyboardEngineOptions {
  currentLevel?: TopicLevel;
  virtualModifiers?: VirtualModifiers;
  onConsumeVirtualModifiers?: () => void;
  onContextMenuBlocked?: () => void;
  onFullscreenChange?: (active: boolean) => void;
}

const MODIFIER_IDS = new Set(["ctrl", "shift", "alt", "meta"]);

const DEFAULT_VIRTUAL: VirtualModifiers = {
  ctrl: false,
  shift: false,
  alt: false,
  meta: false,
};

export function isTokenPressed(
  tokenId: string,
  pressedCodes: Set<string>,
  virtualModifiers: VirtualModifiers = DEFAULT_VIRTUAL
): boolean {
  if (tokenId === "ctrl") {
    return (
      virtualModifiers.ctrl ||
      pressedCodes.has("ControlLeft") ||
      pressedCodes.has("ControlRight")
    );
  }
  if (tokenId === "shift") {
    return (
      virtualModifiers.shift ||
      pressedCodes.has("ShiftLeft") ||
      pressedCodes.has("ShiftRight")
    );
  }
  if (tokenId === "alt") {
    return (
      virtualModifiers.alt ||
      pressedCodes.has("AltLeft") ||
      pressedCodes.has("AltRight")
    );
  }
  if (tokenId === "meta") {
    return (
      virtualModifiers.meta ||
      pressedCodes.has("MetaLeft") ||
      pressedCodes.has("MetaRight")
    );
  }
  return pressedCodes.has(tokenId);
}

export function useKeyboardEngine({
  currentLevel,
  virtualModifiers = DEFAULT_VIRTUAL,
  onConsumeVirtualModifiers,
  onContextMenuBlocked,
  onFullscreenChange,
}: UseKeyboardEngineOptions = {}) {
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const lastHintTimeRef = useRef(0);

  // Автосброс виртуальных Ctrl/Shift/Alt через 8 секунд.
  // Виртуальный Win не сбрасываем по таймеру: в браузере это единственный способ нажать
  // Win-сочетание, он гаснет после второй клавиши или по повторному нажатию кнопки.
  useEffect(() => {
    const anyActive =
      virtualModifiers.ctrl || virtualModifiers.shift || virtualModifiers.alt;

    if (!anyActive || virtualModifiers.meta || !onConsumeVirtualModifiers) return;

    const timer = window.setTimeout(() => {
      onConsumeVirtualModifiers();
    }, 8000);

    return () => window.clearTimeout(timer);
  }, [virtualModifiers, onConsumeVirtualModifiers]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInputFocused =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        Boolean(target?.isContentEditable);
      const activeTopic = useSessionStore.getState().activeTopic;

      if (activeTopic === "typing") {
        return;
      }

      const isModifier =
        event.key === "Control" ||
        event.key === "Shift" ||
        event.key === "Alt" ||
        event.key === "Meta";
      const hasAnyModifier =
        event.ctrlKey || event.altKey || event.metaKey;

      setPressedCodes((prev) => {
        if (prev.has(event.code)) return prev;
        const next = new Set(prev);
        next.add(event.code);
        return next;
      });

      if (isInputFocused) {
        if (!event.repeat && (isModifier || hasAnyModifier)) {
          soundSynth.playKeyClick(isModifier);
        }
        if (
          !isModifier &&
          onConsumeVirtualModifiers &&
          (virtualModifiers.ctrl ||
            virtualModifiers.shift ||
            virtualModifiers.alt ||
            virtualModifiers.meta)
        ) {
          window.setTimeout(() => {
            onConsumeVirtualModifiers();
          }, 40);
        }
        return;
      }

      if (!hasAnyModifier && !isModifier && currentLevel?.topic === "typing") {
        return;
      }

      if (!event.repeat) {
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
            (currentLevel.id === "np1" || currentLevel.id === "np_layout") &&
            event.code === "Space";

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
              virtualModifiers.ctrl ||
              virtualModifiers.shift ||
              virtualModifiers.alt ||
              virtualModifiers.meta;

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

      // Если нажата обычная клавиша при активном виртуальном модификаторе — сбрасываем после обработки
      if (
        !isModifier &&
        onConsumeVirtualModifiers &&
        (virtualModifiers.ctrl ||
          virtualModifiers.shift ||
          virtualModifiers.alt ||
          virtualModifiers.meta)
      ) {
        window.setTimeout(() => {
          onConsumeVirtualModifiers();
        }, 40);
      }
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
  }, [
    currentLevel,
    virtualModifiers,
    onConsumeVirtualModifiers,
    onFullscreenChange,
  ]);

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

  // Режим тренажёра: весь экран + захват ВСЕХ клавиш (Win, Alt + Tab, Ctrl + W…)
  const [keysCaptured, setKeysCaptured] = useState(false);

  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setKeysCaptured(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggleFullIntercept = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await exitCaptureMode();
      } catch {
        // Игнорируем ошибку выхода
      }
      setKeysCaptured(false);
      return;
    }
    try {
      const captured = await enterCaptureMode();
      setKeysCaptured(captured);
      if (captured) {
        toast.success("Режим тренажёра включён", {
          description: "Все сочетания теперь работают здесь. Выйти — зажми Esc.",
        });
      } else {
        toast.warning("Браузер не отдаёт системные клавиши", {
          description: "Откройте тренажёр в Google Chrome или Microsoft Edge, или используйте варианты с Alt.",
        });
      }
    } catch {
      toast.error("Браузер не разрешил полноэкранный режим");
    }
  }, []);

  return {
    pressedCodes,
    blockContextMenu,
    toggleFullIntercept,
    keysCaptured,
  };
}
