import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Gauge,
  GraduationCap,
  RotateCcw,
  Target,
  Timer,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn, soundSynth } from "@/shared/lib";
import {
  FINGER_META,
  findKeyForChar,
  KEYBOARD_ROWS,
  TYPING_EXERCISES,
  type TypingLayout,
} from "../model/typingData";
import { SpeedTestView } from "./SpeedTestView";

interface TypingSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  examMode: boolean;
  pressedCodes: Set<string>;
  onStartTimer: () => void;
  onSolved: (stats: { chars: number; errors: number; timeMs: number }) => void;
}

type TypingMode = "course" | "speed-test";

const CYRILLIC_RE = /[а-яА-ЯёЁ]/;
const LATIN_RE = /[a-zA-Z]/;

export function TypingSimulator({
  level,
  isSolved,
  examMode,
  pressedCodes,
  onStartTimer,
  onSolved,
}: TypingSimulatorProps) {
  const [mode, setMode] = useState<TypingMode>("course");

  const exercise = TYPING_EXERCISES[level.id] ?? TYPING_EXERCISES.typ1;
  const [selectedLayout, setSelectedLayout] = useState<TypingLayout>("RU");

  const activeLayout: TypingLayout = exercise.forcedLayout ?? selectedLayout;
  const targetText = activeLayout === "RU" ? exercise.ru : exercise.en;

  const [cursorIndex, setCursorIndex] = useState(0);
  const [errors, setErrors] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [layoutWarning, setLayoutWarning] = useState<TypingLayout | null>(null);
  const [cpm, setCpm] = useState(0);

  const startTimeRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const resetTyping = useCallback(() => {
    setCursorIndex(0);
    setErrors(0);
    setWrongFlash(false);
    setLayoutWarning(null);
    setCpm(0);
    startTimeRef.current = null;
  }, []);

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

  // Надёжный глобальный ввод в режиме «Курс обучения» без привязки к фокусу
  useEffect(() => {
    if (mode !== "course") return;

    const handleTypingKeyDown = (e: KeyboardEvent) => {
      if (isSolved) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length !== 1) return;

      e.preventDefault();
      onStartTimer();

      if (startTimeRef.current === null) {
        startTimeRef.current = performance.now();
      }

      const expectedChar = targetText[cursorIndex];
      if (!expectedChar) return;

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

      const isLowerExpected =
        expectedChar === expectedChar.toLowerCase() &&
        expectedChar !== expectedChar.toUpperCase();
      const matches =
        e.key === expectedChar ||
        (isLowerExpected && !e.shiftKey && e.key.toLowerCase() === expectedChar);

      if (matches) {
        soundSynth.playKeyClick(false);
        const nextIdx = cursorIndex + 1;
        setCursorIndex(nextIdx);
        setWrongFlash(false);

        if (nextIdx >= targetText.length) {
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

    window.addEventListener("keydown", handleTypingKeyDown);
    return () => window.removeEventListener("keydown", handleTypingKeyDown);
  }, [
    mode,
    isSolved,
    targetText,
    cursorIndex,
    activeLayout,
    errors,
    onStartTimer,
    onSolved,
  ]);

  const expectedChar = targetText[cursorIndex] ?? "";
  const nextHint = useMemo(
    () => (expectedChar ? findKeyForChar(expectedChar, activeLayout) : null),
    [expectedChar, activeLayout]
  );

  const accuracy =
    cursorIndex + errors > 0
      ? Math.max(0, Math.round((cursorIndex / (cursorIndex + errors)) * 100))
      : 100;

  return (
    <section className="flex flex-col gap-4 rounded-[14px] border border-[#27272A] bg-[#18181B] p-5">
      {/* Верхняя строка: Переключатель режимов + RU/EN + Зн/мин + Точность */}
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
            <span>Курс (12 уроков)</span>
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
          {/* Яркий индикатор неверной раскладки */}
          {layoutWarning && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/20 px-4 py-2.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/50">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Неверная раскладка: переключите на {layoutWarning} (Alt + Shift)
              </span>
            </div>
          )}

          {/* Крупный чистый блок текста в стиле Monkeytype (28px, без лишней рамки) */}
          <div className="py-3 font-mono text-[28px] leading-[1.6] tracking-wide select-none">
            <div className="flex flex-wrap break-all">
              {targetText.split("").map((ch, idx) => {
                const isTyped = idx < cursorIndex;
                const isCurrent = idx === cursorIndex;
                const displayChar = ch === " " ? "\u00A0" : ch;

                return (
                  <span
                    key={idx}
                    className={cn(
                      "relative rounded px-[1px] transition-colors",
                      isTyped && "text-[#FAFAFA]",
                      isCurrent &&
                        !wrongFlash &&
                        "text-[#818CF8]",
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
          </div>

          {/* Подпись нужного пальца + виртуальная клавиатура */}
          {!examMode && (
            <div className="flex flex-col items-center gap-2 pt-1">
              {nextHint && !isSolved && (
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full",
                      FINGER_META[nextHint.finger].dotClass
                    )}
                  />
                  <span className="text-[#A1A1AA]">Палец:</span>
                  <strong className="text-[#FAFAFA]">
                    {FINGER_META[nextHint.finger].label}
                  </strong>
                  {nextHint.needsShift && nextHint.shiftCode && (
                    <span className="rounded bg-[#6366F1]/20 px-2 py-0.5 font-mono text-[11px] text-[#C7D2FE]">
                      +{" "}
                      {nextHint.shiftCode === "ShiftLeft"
                        ? "Левый Shift"
                        : "Правый Shift"}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-col items-center gap-1.5 overflow-x-auto pt-1">
                {KEYBOARD_ROWS.map((row, rowIdx) => (
                  <div key={rowIdx} className="flex items-center gap-1.5">
                    {row.map((keyDef) => {
                      const isNextKey = nextHint?.code === keyDef.code;
                      const isNextShift =
                        nextHint?.needsShift &&
                        nextHint.shiftCode === keyDef.code;
                      const isPhysicallyPressed = pressedCodes.has(keyDef.code);
                      const label =
                        activeLayout === "RU" ? keyDef.ru : keyDef.en;
                      const upperLabel =
                        label.length === 1 ? label.toUpperCase() : label;

                      return (
                        <div
                          key={keyDef.code}
                          className={cn(
                            "relative flex h-9 select-none items-center justify-center rounded-md font-mono text-xs font-semibold transition-all duration-75",
                            keyDef.widthClass ?? "w-9",
                            "bg-[#09090B] text-[#A1A1AA]",
                            (isNextKey || isNextShift) &&
                              "scale-105 bg-[#6366F1] text-white shadow-[0_0_14px_rgba(99,102,241,0.75)]",
                            isPhysicallyPressed &&
                              "translate-y-[2px] brightness-125"
                          )}
                        >
                          <span>{upperLabel}</span>
                          {keyDef.hasBump && (
                            <span
                              title="Тактильная насечка"
                              className="absolute bottom-1 h-[2px] w-3 rounded-full bg-white/70"
                            />
                          )}
                        </div>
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
