import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Gauge,
  GraduationCap,
  Info,
  RotateCcw,
  Target,
  Timer,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn, soundSynth } from "@/shared/lib";
import {
  FINGER_META,
  findKeyForChar,
  KEY_GUIDE_DESCRIPTIONS,
  KEYBOARD_ROWS,
  TYPING_EXERCISES,
  type TypingLayout,
  type VirtualKeyDef,
} from "../model/typingData";
import { SpeedTestView } from "./SpeedTestView";

interface TypingSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  examMode: boolean;
  pressedCodes?: Set<string>;
  onStartTimer: () => void;
  onSolved: (stats: { chars: number; errors: number; timeMs: number }) => void;
}

type TypingMode = "course" | "speed-test";

const CYRILLIC_RE = /[а-яА-ЯёЁ]/;
const LATIN_RE = /[a-zA-Z]/;

function formatDebugKey(key: string): string {
  if (key === " ") return "Space (Пробел)";
  return key;
}

export function TypingSimulator({
  level,
  isSolved,
  examMode,
  onStartTimer,
  onSolved,
}: TypingSimulatorProps) {
  const [mode, setMode] = useState<TypingMode>("course");

  const exercise = TYPING_EXERCISES[level.id] ?? TYPING_EXERCISES.typ_space;
  const [selectedLayout, setSelectedLayout] = useState<TypingLayout>("RU");

  const activeLayout: TypingLayout = exercise.forcedLayout ?? selectedLayout;
  const targetText = activeLayout === "RU" ? exercise.ru : exercise.en;

  const [cursorIndex, setCursorIndex] = useState(0);
  const [backspaceBuffer, setBackspaceBuffer] = useState("");
  const [errors, setErrors] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [layoutWarning, setLayoutWarning] = useState<TypingLayout | null>(null);
  const [cpm, setCpm] = useState(0);

  // Локальное отслеживание клавиатуры для 100% надёжной работы в модуле «Печать»
  const [localPressedCodes, setLocalPressedCodes] = useState<Set<string>>(
    new Set()
  );
  const [lastPressedKey, setLastPressedKey] = useState<string>("—");
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [inspectedKey, setInspectedKey] = useState<VirtualKeyDef | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const resetTyping = useCallback(() => {
    setCursorIndex(0);
    setBackspaceBuffer(
      exercise.mode === "backspace_fix"
        ? activeLayout === "RU"
          ? (exercise.initialTextRu ?? "котт")
          : (exercise.initialTextEn ?? "catt")
        : ""
    );
    setErrors(0);
    setWrongFlash(false);
    setLayoutWarning(null);
    setCpm(0);
    startTimeRef.current = null;
  }, [exercise, activeLayout]);

  useEffect(() => {
    resetTyping();
  }, [level.id, activeLayout, mode, resetTyping]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  // Обновление живой скорости (Зн/мин)
  useEffect(() => {
    if (
      mode !== "course" ||
      cursorIndex === 0 ||
      isSolved ||
      !startTimeRef.current
    ) {
      return;
    }
    const elapsedMs = Math.max(400, performance.now() - startTimeRef.current);
    setCpm(Math.round((cursorIndex / (elapsedMs / 1000)) * 60));
  }, [mode, cursorIndex, isSolved]);

  // Отслеживание нажатых клавиш и дебаг-индикатора на уровне окна
  useEffect(() => {
    const handleKeyUp = (e: KeyboardEvent) => {
      setCapsLockActive(e.getModifierState("CapsLock"));
      setLocalPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const handleBlur = () => {
      setLocalPressedCodes(new Set());
    };

    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  // Прямой слушатель ввода в режиме «Курс обучения»
  useEffect(() => {
    if (mode !== "course") return;

    const onKeyDown = (e: KeyboardEvent) => {
      setLastPressedKey(formatDebugKey(e.key));
      setCapsLockActive(e.getModifierState("CapsLock"));
      setLocalPressedCodes((prev) => {
        if (prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });

      if (isSolved) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const isModOnly =
        e.key === "Shift" ||
        e.key === "Control" ||
        e.key === "Alt" ||
        e.key === "Meta";
      if (isModOnly) return;

      // Специальный уровень: Caps Lock (typ_capslock)
      if (exercise.mode === "capslock_word") {
        if (e.key === "CapsLock") {
          onStartTimer();
          soundSynth.playKeyClick(true);
          const nextCaps = e.getModifierState("CapsLock");
          setCapsLockActive(nextCaps);
          if (cursorIndex >= targetText.length && !nextCaps) {
            const totalTimeMs = Math.max(
              500,
              performance.now() - (startTimeRef.current ?? performance.now())
            );
            onSolved({
              chars: targetText.length,
              errors,
              timeMs: totalTimeMs,
            });
          }
          return;
        }
      }

      // Специальный уровень: Backspace (typ_backspace)
      if (exercise.mode === "backspace_fix") {
        if (e.key === "Backspace") {
          e.preventDefault();
          onStartTimer();
          soundSynth.playKeyClick(false);
          if (startTimeRef.current === null) {
            startTimeRef.current = performance.now();
          }
          const nextBuf = backspaceBuffer.slice(0, -1);
          setBackspaceBuffer(nextBuf);
          if (nextBuf === targetText) {
            const totalTimeMs = Math.max(
              500,
              performance.now() - (startTimeRef.current ?? performance.now())
            );
            onSolved({
              chars: targetText.length,
              errors,
              timeMs: totalTimeMs,
            });
          }
          return;
        }
        if (e.key.length === 1) {
          e.preventDefault();
          soundSynth.playError();
          setErrors((prev) => prev + 1);
          setWrongFlash(true);
          window.setTimeout(() => setWrongFlash(false), 260);
        }
        return;
      }

      // Обычные уровни + Enter
      const expectedChar = targetText[cursorIndex];
      if (!expectedChar) return;

      if (expectedChar === "\n") {
        if (e.key === "Enter") {
          e.preventDefault();
          onStartTimer();
          soundSynth.playKeyClick(false);
          if (startTimeRef.current === null) {
            startTimeRef.current = performance.now();
          }
          const nextIdx = cursorIndex + 1;
          setCursorIndex(nextIdx);
          setWrongFlash(false);
          return;
        }
      }

      if (e.key.length !== 1) return;

      e.preventDefault();
      onStartTimer();

      if (startTimeRef.current === null) {
        startTimeRef.current = performance.now();
      }

      // Проверка раскладки по e.key
      if (activeLayout === "RU" && LATIN_RE.test(e.key)) {
        setLayoutWarning("RU");
        soundSynth.playError();
        return;
      }
      if (activeLayout === "EN" && CYRILLIC_RE.test(e.key)) {
        setLayoutWarning("EN");
        soundSynth.playError();
        return;
      }

      setLayoutWarning(null);

      // На уровне Caps Lock требуем, чтобы Caps Lock был включён во время ввода слова
      if (exercise.mode === "capslock_word" && !capsLockActive) {
        soundSynth.playError();
        setWrongFlash(true);
        window.setTimeout(() => setWrongFlash(false), 260);
        return;
      }

      const isLowerExpected =
        expectedChar === expectedChar.toLowerCase() &&
        expectedChar !== expectedChar.toUpperCase();
      const matches =
        e.key === expectedChar ||
        (isLowerExpected &&
          !e.shiftKey &&
          e.key.toLowerCase() === expectedChar);

      if (matches) {
        soundSynth.playKeyClick(false);
        const nextIdx = cursorIndex + 1;
        setCursorIndex(nextIdx);
        setWrongFlash(false);

        if (
          nextIdx >= targetText.length &&
          exercise.mode !== "capslock_word"
        ) {
          const totalTimeMs = Math.max(
            500,
            performance.now() - (startTimeRef.current ?? performance.now())
          );
          onSolved({
            chars: targetText.length,
            errors,
            timeMs: totalTimeMs,
          });
        }
      } else {
        soundSynth.playError();
        setErrors((prev) => prev + 1);
        setWrongFlash(true);
        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = window.setTimeout(() => {
          setWrongFlash(false);
        }, 260);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    mode,
    isSolved,
    exercise.mode,
    targetText,
    cursorIndex,
    backspaceBuffer,
    activeLayout,
    capsLockActive,
    errors,
    onStartTimer,
    onSolved,
  ]);

  const expectedChar = targetText[cursorIndex] ?? "";

  // Определяем целевую клавишу на виртуальной клавиатуре
  const targetKeyHighlight = useMemo(() => {
    if (isSolved) return null;
    if (exercise.mode === "backspace_fix") {
      return {
        code: "Backspace",
        finger: "rp" as const,
        needsShift: false,
        shiftCode: null,
      };
    }
    if (exercise.mode === "capslock_word") {
      if (!capsLockActive && cursorIndex === 0) {
        return {
          code: "CapsLock",
          finger: "lp" as const,
          needsShift: false,
          shiftCode: null,
        };
      }
      if (cursorIndex >= targetText.length && capsLockActive) {
        return {
          code: "CapsLock",
          finger: "lp" as const,
          needsShift: false,
          shiftCode: null,
        };
      }
    }
    return expectedChar ? findKeyForChar(expectedChar, activeLayout) : null;
  }, [
    isSolved,
    exercise.mode,
    capsLockActive,
    cursorIndex,
    targetText.length,
    expectedChar,
    activeLayout,
  ]);

  const accuracy =
    cursorIndex + errors > 0
      ? Math.max(0, Math.round((cursorIndex / (cursorIndex + errors)) * 100))
      : 100;

  const inspectedGuideText = useMemo(() => {
    if (!inspectedKey) return null;
    if (KEY_GUIDE_DESCRIPTIONS[inspectedKey.code]) {
      return KEY_GUIDE_DESCRIPTIONS[inspectedKey.code];
    }
    const label = activeLayout === "RU" ? inspectedKey.ru : inspectedKey.en;
    return `Клавиша «${label.toUpperCase()}» — нажимай пальцем: ${FINGER_META[inspectedKey.finger].label}.`;
  }, [inspectedKey, activeLayout]);

  return (
    <section className="flex flex-col gap-3.5 rounded-[14px] border border-[#27272A] bg-[#18181B] p-5">
      {/* Верхняя панель: Переключатель режимов + RU/EN + Зн/мин + Точность */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          role="tablist"
          className="inline-flex flex-wrap gap-1 rounded-xl bg-[#09090B] p-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "course"}
            onClick={(e) => {
              e.currentTarget.blur();
              setMode("course");
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors",
              mode === "course"
                ? "bg-[#6366F1] text-white"
                : "text-[#A1A1AA] hover:text-[#FAFAFA]"
            )}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Курс (17 уроков)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "speed-test"}
            onClick={(e) => {
              e.currentTarget.blur();
              setMode("speed-test");
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors",
              mode === "speed-test"
                ? "bg-[#6366F1] text-white"
                : "text-[#A1A1AA] hover:text-[#FAFAFA]"
            )}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>Тест скорости</span>
          </button>
        </div>

        {mode === "course" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg bg-[#09090B] p-0.5 text-xs">
              <button
                type="button"
                disabled={exercise.forcedLayout === "EN"}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setSelectedLayout("RU");
                }}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  activeLayout === "RU"
                    ? "bg-[#202025] text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-35"
                )}
              >
                RU
              </button>
              <button
                type="button"
                disabled={exercise.forcedLayout === "RU"}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setSelectedLayout("EN");
                }}
                className={cn(
                  "rounded-md px-2.5 py-1 font-medium transition-colors",
                  activeLayout === "EN"
                    ? "bg-[#202025] text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-35"
                )}
              >
                EN
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-2.5 py-1.5 text-xs text-[#A1A1AA]">
              <Gauge className="h-3.5 w-3.5 text-[#818CF8]" />
              <strong className="font-mono text-[#FAFAFA]">{cpm} Зн/мин</strong>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-2.5 py-1.5 text-xs text-[#A1A1AA]">
              <Target className="h-3.5 w-3.5 text-[#10B981]" />
              <strong className="font-mono text-[#FAFAFA]">{accuracy}%</strong>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                resetTyping();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#202025] px-2.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Заново</span>
            </button>
          </div>
        )}
      </div>

      {mode === "speed-test" ? (
        <SpeedTestView />
      ) : (
        <>
          {/* Короткая выноска-подсказка по клавише уровня */}
          {exercise.callout && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C7D2FE]">
              <span className="inline-flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-[#818CF8]" />
                <span>{exercise.callout}</span>
              </span>

              {exercise.mode === "capslock_word" && (
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold",
                    capsLockActive
                      ? "bg-[#10B981]/20 text-[#10B981]"
                      : "bg-[#27272A] text-[#A1A1AA]"
                  )}
                >
                  Caps Lock: {capsLockActive ? "ВКЛ" : "ВЫКЛ"}
                </span>
              )}
            </div>
          )}

          {/* Яркий индикатор неверной раскладки */}
          {layoutWarning && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/20 px-4 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/50">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Неверная раскладка: переключите на {layoutWarning} (Alt + Shift)
              </span>
            </div>
          )}

          {/* Крупный чистый блок текста (28px, без лишней рамки) */}
          <div className="py-2 font-mono text-[28px] leading-[1.6] tracking-wide select-none">
            {exercise.mode === "backspace_fix" ? (
              <div className="flex items-center gap-1">
                <span className="text-[#FAFAFA]">{backspaceBuffer}</span>
                <span className="inline-block h-[1.1em] w-[3px] animate-pulse rounded-full bg-[#6366F1]" />
                <span className="ml-3 text-base text-[#71717A]">
                  → должно остаться: <strong className="text-[#10B981]">{targetText}</strong>
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center break-all">
                  {targetText.split("").map((ch, idx) => {
                    const isTyped = idx < cursorIndex;
                    const isCurrent = idx === cursorIndex;

                    if (ch === "\n") {
                      return (
                        <span key={idx} className="contents">
                          <span
                            className={cn(
                              "relative mx-1 inline-flex items-center rounded px-1.5 text-base",
                              isTyped && "text-[#10B981]",
                              isCurrent && "bg-[#6366F1] text-white",
                              !isTyped && !isCurrent && "text-[#52525B]"
                            )}
                          >
                            ↵ Enter
                          </span>
                          <span className="basis-full" />
                        </span>
                      );
                    }

                    const displayChar = ch === " " ? "\u00A0" : ch;

                    return (
                      <span
                        key={idx}
                        className={cn(
                          "relative rounded px-[1px] transition-colors",
                          isTyped && "text-[#FAFAFA]",
                          isCurrent && !wrongFlash && "text-[#818CF8]",
                          isCurrent &&
                            wrongFlash &&
                            "bg-[#F43F5E]/25 text-[#F43F5E]",
                          !isTyped && !isCurrent && "text-[#52525B]"
                        )}
                      >
                        {isCurrent && (
                          <span className="absolute -left-[1px] top-1 h-[1.15em] w-[2.5px] animate-pulse rounded-full bg-[#6366F1]" />
                        )}
                        {displayChar}
                      </span>
                    );
                  })}
                </div>

                {exercise.mode === "capslock_word" &&
                  cursorIndex >= targetText.length &&
                  capsLockActive && (
                    <span className="text-sm font-medium text-amber-400">
                      Отлично! Теперь нажми Caps Lock ещё раз, чтобы выключить
                      его.
                    </span>
                  )}
              </div>
            )}
          </div>

          {/* Плашка «Гид по клавишам» при наведении / клике + палец + дебаг-индикатор */}
          {!examMode && (
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  {inspectedGuideText ? (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#6366F1]/15 px-3 py-1 font-medium text-[#E0E7FF]">
                      <Info className="h-3.5 w-3.5 text-[#818CF8]" />
                      <span>{inspectedGuideText}</span>
                    </span>
                  ) : targetKeyHighlight && !isSolved ? (
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={cn(
                          "h-2.5 w-2.5 rounded-full",
                          FINGER_META[targetKeyHighlight.finger].dotClass
                        )}
                      />
                      <span className="text-[#A1A1AA]">Палец:</span>
                      <strong className="text-[#FAFAFA]">
                        {FINGER_META[targetKeyHighlight.finger].label}
                      </strong>
                      {targetKeyHighlight.needsShift &&
                        targetKeyHighlight.shiftCode && (
                          <span className="rounded bg-[#6366F1]/20 px-2 py-0.5 font-mono text-[11px] text-[#C7D2FE]">
                            +{" "}
                            {targetKeyHighlight.shiftCode === "ShiftLeft"
                              ? "Левый Shift"
                              : "Правый Shift"}
                          </span>
                        )}
                    </span>
                  ) : (
                    <span className="text-[#71717A]">
                      Наведи или кликни по любой клавише, чтобы узнать её роль
                    </span>
                  )}
                </div>

                {/* Визуальный дебаг-индикатор последней нажатой клавиши */}
                <span className="rounded-md bg-[#09090B] px-2.5 py-1 font-mono text-[11px] text-[#A1A1AA]">
                  Последняя нажатая клавиша:{" "}
                  <strong className="text-[#FAFAFA]">{lastPressedKey}</strong>
                </span>
              </div>

              {/* Крупная контрастная виртуальная клавиатура */}
              <div className="flex w-full flex-col items-center gap-1.5 overflow-x-auto pt-4">
                {KEYBOARD_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="flex items-center gap-1.5">
                    {row.map((keyDef) => {
                      const isNextKey =
                        targetKeyHighlight?.code === keyDef.code;
                      const isNextShift =
                        targetKeyHighlight?.needsShift &&
                        targetKeyHighlight.shiftCode === keyDef.code;
                      const isTarget = isNextKey || isNextShift;
                      const isPhysicallyPressed = localPressedCodes.has(
                        keyDef.code
                      );
                      const isCapsOn =
                        keyDef.code === "CapsLock" && capsLockActive;
                      const label =
                        activeLayout === "RU" ? keyDef.ru : keyDef.en;
                      const upperLabel =
                        label.length === 1 ? label.toUpperCase() : label;

                      return (
                        <button
                          key={keyDef.code}
                          type="button"
                          onMouseEnter={() => setInspectedKey(keyDef)}
                          onMouseLeave={() => setInspectedKey(null)}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            setInspectedKey(keyDef);
                          }}
                          className={cn(
                            "relative flex h-10 select-none items-center justify-center rounded-lg border font-mono text-xs font-semibold transition-all duration-75",
                            keyDef.widthClass ?? "w-10",
                            isTarget
                              ? "scale-105 border-[#818CF8] bg-[#6366F1] text-white shadow-[0_0_18px_rgba(99,102,241,0.85)] ring-2 ring-[#818CF8]/60"
                              : isCapsOn
                                ? "border-[#10B981] bg-[#10B981]/20 text-[#10B981]"
                                : "border-[#27272A] bg-zinc-900 text-zinc-200 hover:border-[#3F3F46] hover:bg-zinc-800",
                            isPhysicallyPressed &&
                              "translate-y-[2px] brightness-125"
                          )}
                        >
                          {isTarget && (
                            <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 animate-bounce text-[#818CF8]">
                              <ArrowDown className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <span>{upperLabel}</span>
                          {keyDef.hasBump && (
                            <span
                              title="Тактильная насечка"
                              className="absolute bottom-1 h-[2px] w-3.5 rounded-full bg-white/80"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
