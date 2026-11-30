import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Gauge,
  Globe,
  GraduationCap,
  Hand,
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

  // Обновление живой скорости (Зн/мин) в режиме курса
  useEffect(() => {
    if (mode !== "course" || cursorIndex === 0 || isSolved || !startTimeRef.current) {
      return;
    }
    const elapsedMs = Math.max(400, performance.now() - startTimeRef.current);
    setCpm(Math.round((cursorIndex / (elapsedMs / 1000)) * 60));
  }, [mode, cursorIndex, isSolved]);

  // Перехват печати в режиме «Курс обучения»
  useEffect(() => {
    if (mode !== "course") return;

    const handleKeyDown = (e: KeyboardEvent) => {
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

      // Проверка правильной раскладки компьютера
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

      if (e.key === expectedChar) {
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

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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
    <section className="flex flex-col gap-3 rounded-[14px] border border-[#27272A] bg-[#18181B] p-4">
      {/* Верхняя панель с сегментированным переключателем режимов */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[#27272A] pb-3">
        <div
          role="tablist"
          className="inline-flex flex-wrap gap-1 rounded-xl border border-[#27272A] bg-[#09090B] p-1 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "course"}
            onClick={() => setMode("course")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors",
              mode === "course"
                ? "bg-[#6366F1] text-white"
                : "text-[#A1A1AA] hover:text-[#FAFAFA]"
            )}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Курс обучения (12 уроков)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === "speed-test"}
            onClick={() => setMode("speed-test")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors",
              mode === "speed-test"
                ? "bg-[#6366F1] text-white"
                : "text-[#A1A1AA] hover:text-[#FAFAFA]"
            )}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>Тест скорости (Свободная печать)</span>
          </button>
        </div>

        {/* Элементы управления режима курса */}
        {mode === "course" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-[#27272A] bg-[#09090B] p-0.5 text-xs">
              <button
                type="button"
                disabled={exercise.forcedLayout === "EN"}
                onClick={() => setSelectedLayout("RU")}
                className={cn(
                  "rounded-md px-2.5 py-0.5 font-medium transition-colors",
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
                onClick={() => setSelectedLayout("EN")}
                className={cn(
                  "rounded-md px-2.5 py-0.5 font-medium transition-colors",
                  activeLayout === "EN"
                    ? "bg-[#202025] text-[#FAFAFA]"
                    : "text-[#A1A1AA] hover:text-[#FAFAFA] disabled:opacity-35"
                )}
              >
                EN
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 py-1 text-xs text-[#A1A1AA]">
              <Gauge className="h-3.5 w-3.5 text-[#818CF8]" />
              <strong className="font-mono text-[#FAFAFA]">{cpm} Зн/мин</strong>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#09090B] px-2.5 py-1 text-xs text-[#A1A1AA]">
              <Target className="h-3.5 w-3.5 text-[#10B981]" />
              <strong className="font-mono text-[#FAFAFA]">{accuracy}%</strong>
            </div>

            <button
              type="button"
              onClick={resetTyping}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-[#27272A] bg-[#202025] px-2.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Заново</span>
            </button>
          </div>
        )}
      </div>

      {/* Режим свободного замера скорости */}
      {mode === "speed-test" ? (
        <SpeedTestView />
      ) : (
        <>
          {/* Стартовый гайд постановки рук на Уровне 1 */}
          {level.id === "typ1" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#6366F1]/40 bg-[#6366F1]/10 px-4 py-2.5 text-xs text-zinc-200">
              <div className="flex items-center gap-2">
                <Hand className="h-4 w-4 shrink-0 text-[#818CF8]" />
                <span>
                  <strong className="text-[#FAFAFA]">
                    Найди пальцами насечки (выступы) на клавишах А (F) и О (J).
                  </strong>{" "}
                  Левая рука:{" "}
                  <span className="font-mono text-sky-300">Ф Ы В А</span> (
                  <span className="font-mono">A S D F</span>), правая:{" "}
                  <span className="font-mono text-violet-300">О Л Д Ж</span> (
                  <span className="font-mono">J K L ;</span>), большие пальцы —
                  на <span className="font-mono text-indigo-300">Пробел</span>.
                </span>
              </div>
            </div>
          )}

          {/* Предупреждение о неверной раскладке */}
          {layoutWarning && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 py-2 text-xs font-medium text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Переключи раскладку на {layoutWarning} с помощью Alt + Shift или
                Win + Пробел
              </span>
            </div>
          )}

          {/* Строка печати */}
          <div
            className={cn(
              "rounded-xl border bg-[#09090B] px-5 py-4 font-mono text-xl leading-relaxed tracking-wide transition-colors sm:text-2xl",
              wrongFlash
                ? "border-[#F43F5E] shadow-[0_0_0_1px_rgba(244,63,94,0.35)]"
                : isSolved
                  ? "border-[#10B981]"
                  : "border-[#27272A]"
            )}
          >
            <div className="flex flex-wrap break-all">
              {targetText.split("").map((ch, idx) => {
                const isTyped = idx < cursorIndex;
                const isCurrent = idx === cursorIndex;
                const displayChar = ch === " " ? "\u00A0" : ch;

                return (
                  <span
                    key={idx}
                    className={cn(
                      "rounded px-[1px] transition-colors",
                      isTyped && "text-[#10B981]",
                      isCurrent &&
                        !wrongFlash &&
                        "bg-[#6366F1] text-white shadow-[0_0_12px_rgba(99,102,241,0.55)]",
                      isCurrent && wrongFlash && "bg-[#F43F5E] text-white",
                      !isTyped && !isCurrent && "text-zinc-500"
                    )}
                  >
                    {displayChar}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Индикатор нужного пальца */}
          {!examMode && nextHint && !isSolved && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#27272A] bg-[#111114] px-3.5 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2.5 w-2.5 rounded-full",
                    FINGER_META[nextHint.finger].dotClass
                  )}
                />
                <span className="text-[#A1A1AA]">Нажимай пальцем:</span>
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
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#A1A1AA]">
                <Globe className="h-3.5 w-3.5" />
                <span>
                  {cursorIndex}/{targetText.length} симв.
                </span>
              </div>
            </div>
          )}

          {/* Виртуальная клавиатура с цветовыми зонами пальцев */}
          {!examMode && (
            <div className="flex flex-col items-center gap-1.5 overflow-x-auto rounded-xl border border-[#27272A] bg-[#09090B] p-3">
              {KEYBOARD_ROWS.map((row, rowIdx) => (
                <div key={rowIdx} className="flex items-center gap-1.5">
                  {row.map((keyDef) => {
                    const isNextKey = nextHint?.code === keyDef.code;
                    const isNextShift =
                      nextHint?.needsShift && nextHint.shiftCode === keyDef.code;
                    const isPhysicallyPressed = pressedCodes.has(keyDef.code);
                    const label =
                      activeLayout === "RU" ? keyDef.ru : keyDef.en;
                    const upperLabel =
                      label.length === 1 ? label.toUpperCase() : label;

                    return (
                      <div
                        key={keyDef.code}
                        className={cn(
                          "relative flex h-9 select-none items-center justify-center rounded-md border font-mono text-xs font-semibold transition-all duration-75",
                          keyDef.widthClass ?? "w-9",
                          FINGER_META[keyDef.finger].zoneClass,
                          (isNextKey || isNextShift) &&
                            "scale-105 border-[#FAFAFA] bg-[#6366F1] text-white shadow-[0_0_14px_rgba(99,102,241,0.75)] ring-2 ring-[#818CF8]",
                          isPhysicallyPressed && "translate-y-[2px] brightness-125"
                        )}
                      >
                        <span>{upperLabel}</span>
                        {keyDef.hasBump && (
                          <span
                            title="Тактильная насечка"
                            className="absolute bottom-1 h-[2px] w-3 rounded-full bg-white/80"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

              {/* Легенда цветовых зон пальцев */}
              <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-[10.5px] text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  Мизинец
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Безымянный
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Средний
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  Лев. указательный
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-violet-400" />
                  Прав. указательный
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-indigo-400" />
                  Большой (Пробел)
                </span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
