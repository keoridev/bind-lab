import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Gauge,
  GraduationCap,
  Info,
  Palette,
  RotateCcw,
  Target,
  Timer,
} from "lucide-react";
import { LEVELS_BY_TOPIC, type TopicLevel } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { cn, soundSynth } from "@/shared/lib";
import {
  type ExpectedKeyHint,
  FINGER_META,
  type FingerId,
  findKeyForChar,
  KEY_GUIDE_DESCRIPTIONS,
  KEYBOARD_ROWS,
  TYPING_EXERCISES,
  type TypingLayout,
  type VirtualKeyDef,
} from "../model/typingData";
import { FINGER_ZONE_STORAGE_KEY, getActiveFingers } from "../model/fingers";
import { HandsGuide } from "./HandsGuide";
import { KeyboardDeck } from "./KeyboardDeck";
import { StatusItem, StatusStrip } from "./StatusStrip";
import { SpeedTestView } from "./SpeedTestView";

const KEY_NAMES: Record<string, string> = {
  Space: "Пробел",
  Enter: "Enter",
  Backspace: "Backspace",
  CapsLock: "Caps Lock",
  Tab: "Tab",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
};

function keyLabel(code: string, layout: TypingLayout): string {
  if (KEY_NAMES[code]) return KEY_NAMES[code];
  const def = KEYBOARD_ROWS.flat().find((k) => k.code === code);
  if (!def) return code;
  const label = layout === "RU" ? def.ru : def.en;
  return label.length === 1 ? label.toUpperCase() : label;
}

const SHIFT_FINGER: Record<"ShiftLeft" | "ShiftRight", FingerId> = {
  ShiftLeft: "lp",
  ShiftRight: "rp",
};

/** Подписи над поднятыми пальцами на рисунке рук. */
function fingerKeyLabels(
  hint: ExpectedKeyHint | null,
  layout: TypingLayout
): Partial<Record<FingerId, string>> {
  if (!hint) return {};
  const labels: Partial<Record<FingerId, string>> = {
    [hint.finger]: keyLabel(hint.code, layout),
  };
  if (hint.needsShift && hint.shiftCode) labels[SHIFT_FINGER[hint.shiftCode]] = "Shift";
  return labels;
}

function KeyChip({ finger, children }: { finger: FingerId; children: React.ReactNode }) {
  return (
    <kbd
      className="inline-flex min-w-9 items-center justify-center rounded-lg border-2 px-2.5 py-0.5 font-mono text-base font-bold text-text-primary shadow-sm"
      style={{
        borderColor: `var(${FINGER_META[finger].colorVar})`,
        backgroundColor: `color-mix(in oklab, var(${FINGER_META[finger].colorVar}) 22%, var(--bl-bg-card))`,
      }}
    >
      {children}
    </kbd>
  );
}

/** Крупная подсказка прямо над клавиатурой: какую клавишу и каким пальцем. */
function FingerCallout({ hint, layout }: { hint: ExpectedKeyHint; layout: TypingLayout }) {
  const meta = FINGER_META[hint.finger];
  const shiftFinger = hint.needsShift && hint.shiftCode ? SHIFT_FINGER[hint.shiftCode] : null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-base text-text-primary">
      {shiftFinger && (
        <>
          <span>Зажми</span>
          <KeyChip finger={shiftFinger}>Shift</KeyChip>
          <strong>{FINGER_META[shiftFinger].instrumental}</strong>
          <span>и</span>
        </>
      )}
      <span>{shiftFinger ? "нажми" : "Нажми"}</span>
      <KeyChip finger={hint.finger}>{keyLabel(hint.code, layout)}</KeyChip>
      <strong>{meta.instrumental}</strong>
    </span>
  );
}

function readFingerZonesPref(): boolean {
  try {
    return localStorage.getItem(FINGER_ZONE_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export interface TypingSimulatorProps {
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

export function BlindTypingView({
  level,
  isSolved,
  examMode,
  onStartTimer,
  onSolved,
}: TypingSimulatorProps) {
  const [mode, setMode] = useState<TypingMode>(
    () => useSessionStore.getState().launchTypingMode ?? "course"
  );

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
  const [showFingerZones, setShowFingerZones] = useState(readFingerZonesPref);

  const toggleFingerZones = () => {
    setShowFingerZones((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(FINGER_ZONE_STORAGE_KEY, next ? "on" : "off");
      } catch {
        // Без сохранения выбор просто не запомнится
      }
      return next;
    });
  };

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

  // Сброс при смене раскладки или режима внутри уровня (смена уровня перемонтирует компонент)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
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

  const handsFingers = isSolved ? [] : getActiveFingers(targetKeyHighlight);
  const handsKeys = isSolved ? {} : fingerKeyLabels(targetKeyHighlight, activeLayout);
  const targetCodes = isSolved || !targetKeyHighlight
    ? []
    : [
        targetKeyHighlight.code,
        ...(targetKeyHighlight.needsShift && targetKeyHighlight.shiftCode
          ? [targetKeyHighlight.shiftCode]
          : []),
      ];

  const segBtn = (active: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
      active ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
    );

  return (
    <div className="flex flex-col gap-4">
      {/* Верхняя строка: режим + один блок метрик и статусов */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="inline-flex gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "course"}
            onClick={(e) => {
              e.currentTarget.blur();
              setMode("course");
            }}
            className={segBtn(mode === "course")}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            Курс ({LEVELS_BY_TOPIC.typing.length} уроков)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "speed-test"}
            onClick={(e) => {
              e.currentTarget.blur();
              setMode("speed-test");
            }}
            className={segBtn(mode === "speed-test")}
          >
            <Timer className="h-3.5 w-3.5" />
            Тест скорости
          </button>
        </div>

        {mode === "course" && (
          <StatusStrip>
            <div className="flex items-center px-2">
              <div className="inline-flex rounded-lg bg-bg-primary p-0.5 text-xs">
                {(["RU", "EN"] as const).map((lng) => (
                  <button
                    key={lng}
                    type="button"
                    disabled={exercise.forcedLayout !== undefined && exercise.forcedLayout !== lng}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setSelectedLayout(lng);
                    }}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-semibold transition-colors",
                      activeLayout === lng
                        ? "bg-surface-hover text-text-primary"
                        : "text-text-secondary hover:text-text-primary disabled:opacity-35"
                    )}
                  >
                    {lng}
                  </button>
                ))}
              </div>
            </div>
            <StatusItem
              icon={<Gauge className="h-4 w-4 text-accent-soft" />}
              label="Скорость"
              value={`${cpm} Зн/мин`}
            />
            <StatusItem
              icon={<Target className="h-4 w-4 text-success" />}
              label="Точность"
              value={`${accuracy}%`}
            />
            <StatusItem
              label="Caps Lock"
              value={capsLockActive ? "ВКЛ" : "выкл"}
              tone={capsLockActive ? "success" : "muted"}
            />
            <StatusItem label="Последняя" value={lastPressedKey} />
            <div className="px-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  resetTyping();
                }}
                title="Начать упражнение заново"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Заново
              </button>
            </div>
          </StatusStrip>
        )}
      </div>

      {mode === "speed-test" ? (
        <SpeedTestView />
      ) : (
        <>
          {layoutWarning && (
            <div className="flex items-center gap-2 rounded-xl bg-warning/20 px-4 py-2 text-sm font-semibold text-warning ring-1 ring-warning/50">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Неверная раскладка: переключите на {layoutWarning} (Alt + Shift)</span>
            </div>
          )}

          {/* Центр внимания: текст и действие прямо сейчас */}
          <div className="flex flex-col items-center gap-5 rounded-2xl border border-border-subtle bg-bg-elevated px-6 py-8">
            {exercise.callout && (
              <p className="inline-flex items-center gap-1.5 text-xs text-accent-pale">
                <Info className="h-3.5 w-3.5 text-accent-soft" />
                {exercise.callout}
              </p>
            )}

            <div className="max-w-full select-none font-mono text-[34px] leading-[1.55] tracking-wide">
              {exercise.mode === "backspace_fix" ? (
                <div className="flex flex-wrap items-center justify-center gap-1">
                  <span className="text-text-primary">{backspaceBuffer}</span>
                  <span className="inline-block h-[1.1em] w-[3px] animate-pulse rounded-full bg-accent" />
                  <span className="ml-3 text-base text-text-muted">
                    → должно остаться: <strong className="text-success">{targetText}</strong>
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <div className="flex flex-wrap items-center justify-center break-all">
                    {targetText.split("").map((ch, idx) => {
                      const isTyped = idx < cursorIndex;
                      const isCurrent = idx === cursorIndex;

                      if (ch === "\n") {
                        return (
                          <span key={idx} className="contents">
                            <span
                              className={cn(
                                "mx-1 inline-flex items-center rounded px-1.5 text-base",
                                isTyped && "text-success",
                                isCurrent && "bg-accent text-white",
                                !isTyped && !isCurrent && "text-text-faint"
                              )}
                            >
                              ↵ Enter
                            </span>
                            <span className="basis-full" />
                          </span>
                        );
                      }

                      return (
                        <span
                          key={idx}
                          className={cn(
                            "relative rounded px-[1px] transition-colors",
                            isTyped && "text-text-primary",
                            isCurrent && !wrongFlash && "text-accent-soft",
                            isCurrent && wrongFlash && "bg-error/25 text-error",
                            !isTyped && !isCurrent && "text-text-faint"
                          )}
                        >
                          {isCurrent && (
                            <span className="absolute -left-[1px] top-1 h-[1.15em] w-[2.5px] animate-pulse rounded-full bg-accent" />
                          )}
                          {ch === " " ? "\u00A0" : ch}
                        </span>
                      );
                    })}
                  </div>

                  {exercise.mode === "capslock_word" &&
                    cursorIndex >= targetText.length &&
                    capsLockActive && (
                      <span className="text-sm font-medium text-warning">
                        Отлично! Теперь нажми Caps Lock ещё раз, чтобы выключить его.
                      </span>
                    )}
                </div>
              )}
            </div>

            {/* Что нажать прямо сейчас */}
            {!examMode && (
              <div className="min-h-9 text-center">
                {inspectedGuideText ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-accent/15 px-3 py-1.5 text-sm font-medium text-accent-faint">
                    <Info className="h-4 w-4 text-accent-soft" />
                    {inspectedGuideText}
                  </span>
                ) : targetKeyHighlight && !isSolved ? (
                  <FingerCallout hint={targetKeyHighlight} layout={activeLayout} />
                ) : (
                  <span className="text-sm text-text-muted">Наведи на клавишу, чтобы узнать её роль</span>
                )}
              </div>
            )}
          </div>

          {!examMode && (
            <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <KeyboardDeck
                  layout={activeLayout}
                  zones={showFingerZones}
                  targetCodes={targetCodes}
                  pressedCodes={localPressedCodes}
                  capsOn={capsLockActive}
                  onHover={setInspectedKey}
                  onSelect={setInspectedKey}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      toggleFingerZones();
                    }}
                    aria-pressed={showFingerZones}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
                      showFingerZones
                        ? "border-accent/40 bg-accent/10 text-text-primary"
                        : "border-border-subtle text-text-secondary hover:text-text-primary"
                    )}
                  >
                    <Palette className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
                    Зоны пальцев: {showFingerZones ? "вкл" : "выкл"}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-border-subtle bg-bg-elevated p-3 lg:w-[340px] lg:shrink-0">
                <HandsGuide activeFingers={handsFingers} fingerKeys={handsKeys} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
