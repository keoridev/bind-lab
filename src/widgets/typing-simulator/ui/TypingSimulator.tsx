import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Flame,
  MoreHorizontal,
  Lightbulb,
  Palette,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { useSessionStore, type TypingHubMode } from "@/entities/session";
import { cn, soundSynth } from "@/shared/lib";
import { FINGER_ZONE_STORAGE_KEY, getActiveFingers } from "../model/fingers";
import {
  type KeyFilterId,
  lookupKeyEncyclopedia,
  matchesKeyFilter,
  searchKeyCodes,
} from "../model/keyEncyclopedia";
import {
  type ExpectedKeyHint,
  FINGER_META,
  type FingerId,
  findKeyForChar,
  KEYBOARD_ROWS,
  TYPING_EXERCISES,
  type TypingLayout,
  type VirtualKeyDef,
} from "../model/typingData";
import { getExamAdvice } from "../model/examAdvice";
import { segmentText } from "../model/textSegments";
import { HandsGuide } from "./HandsGuide";
import { KeyFinder } from "./KeyFinder";
import { SpeedTestView } from "./SpeedTestView";
import { WarmupView } from "./WarmupView";

const KEY_NAMES: Record<string, string> = {
  Space: "Пробел",
  Enter: "Enter",
  Backspace: "Backspace",
  CapsLock: "Caps Lock",
  Tab: "Tab",
  Delete: "Del",
  Escape: "Esc",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  AltLeft: "Alt",
  AltRight: "Alt",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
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

function fingerKeyLabels(
  hint: ExpectedKeyHint | null,
  layout: TypingLayout
): Partial<Record<FingerId, string>> {
  if (!hint) return {};
  const labels: Partial<Record<FingerId, string>> = {
    [hint.finger]: keyLabel(hint.code, layout),
  };
  if (hint.needsShift && hint.shiftCode) {
    labels[SHIFT_FINGER[hint.shiftCode]] = "Shift";
  }
  return labels;
}

function readFingerZonesPref(): boolean {
  try {
    return localStorage.getItem(FINGER_ZONE_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

interface ExamOutcome {
  passed: boolean;
  accuracy: number;
  cpm: number;
  errors: number;
  minAccuracy: number;
  minCpm: number;
}

interface TypingSimulatorProps {
  /** Открыт свободный тест скорости (уровень при этом не показывается). */
  speedTest: boolean;
  onSpeedTestChange: (open: boolean) => void;
  level: TopicLevel;
  isSolved: boolean;
  examMode: boolean;
  pressedCodes?: Set<string>;
  onStartTimer: () => void;
  onSolved: (stats: { chars: number; errors: number; timeMs: number }) => void;
  /** Урок начат заново: повтор экзамена или смена раскладки. */
  onRestart?: () => void;
}

const CYRILLIC_RE = /[а-яА-ЯёЁ]/;
const LATIN_RE = /[a-zA-Z]/;

type HubCardId = TypingHubMode | "speed";

/** Крупные вкладки режимов «Печати»: название + короткое «что тут делать». */
const HUB_CARDS: {
  id: HubCardId;
  label: string;
  hint: string;
}[] = [
  { id: "keys", label: "Изучение клавиш", hint: "Где какая клавиша" },
  { id: "touch", label: "Слепая печать", hint: "Печатать, не глядя" },
  { id: "speed", label: "Проверить скорость", hint: "Слова или предложения" },
  { id: "inspector", label: "Что за клавиша?", hint: "Нажми и узнай" },
];

const LAYOUT_PREF_KEY = "bindlab-typing-layout";

function readLayoutPref(): TypingLayout {
  try {
    return localStorage.getItem(LAYOUT_PREF_KEY) === "EN" ? "EN" : "RU";
  } catch {
    return "RU";
  }
}

export function TypingSimulator({
  level,
  isSolved,
  examMode,
  onStartTimer,
  onSolved,
  onRestart,
  speedTest: showFreeSpeedTest,
  onSpeedTestChange: setShowFreeSpeedTest,
}: TypingSimulatorProps) {
  const typingMode = useSessionStore((s) => s.typingMode);
  const setTypingMode = useSessionStore((s) => s.setTypingMode);

  const recordKeyStats = useSessionStore((s) => s.recordKeyStats);
  const [showWarmup, setShowWarmup] = useState(false);
  const [selectedLayout, setSelectedLayoutState] = useState<TypingLayout>(readLayoutPref);
  const setSelectedLayout = (layout: TypingLayout) => {
    setSelectedLayoutState(layout);
    try {
      localStorage.setItem(LAYOUT_PREF_KEY, layout);
    } catch {
      // не сохранилось — выбор живёт до перезагрузки
    }
  };
  const [showFingerZones, setShowFingerZones] = useState(readFingerZonesPref);

  const exercise = TYPING_EXERCISES[level.id] ?? TYPING_EXERCISES.typ_space;
  const activeLayout: TypingLayout = exercise.forcedLayout ?? selectedLayout;
  const targetText = activeLayout === "RU" ? exercise.ru : exercise.en;

  const isExamLevel = Boolean(level.isExam);
  const hideHints = examMode || isExamLevel || level.hintMode === "none";
  // «Ослабленная» подсказка: рука и палец видны, а нужная клавиша — нет.
  const reducedHints = !hideHints && level.hintMode === "reduced";

  // Состояние текущего упражнения
  const [cursorIndex, setCursorIndex] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [backspaceBuffer, setBackspaceBuffer] = useState("");
  const [errors, setErrors] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [layoutWarning, setLayoutWarning] = useState<TypingLayout | null>(null);
  const [cpm, setCpm] = useState(0);
  const [examOutcome, setExamOutcome] = useState<ExamOutcome | null>(null);

  // Живая клавиатура + режим «Что за клавиша?»
  const [localPressedCodes, setLocalPressedCodes] = useState<Set<string>>(
    new Set()
  );
  const [capsLockActive, setCapsLockActive] = useState(false);
  const [inspectedCode, setInspectedCode] = useState<string>("Space");
  const [keyFilter, setKeyFilter] = useState<KeyFilterId>("all");
  const [keyQuery, setKeyQuery] = useState("");
  const [selectedShortcutIdx, setSelectedShortcutIdx] = useState<number | null>(
    null
  );

  const startTimeRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const toggleFingerZones = () => {
    setShowFingerZones((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(FINGER_ZONE_STORAGE_KEY, next ? "on" : "off");
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resetLesson = useCallback(() => {
    onRestart?.();
    setCursorIndex(0);
    setSequenceIndex(0);
    setErrors(0);
    setCpm(0);
    setWrongFlash(false);
    setLayoutWarning(null);
    setExamOutcome(null);
    startTimeRef.current = null;
    if (exercise.mode === "backspace_fix") {
      setBackspaceBuffer(
        activeLayout === "RU"
          ? (exercise.initialTextRu ?? "котт")
          : (exercise.initialTextEn ?? "catt")
      );
    } else {
      setBackspaceBuffer("");
    }
  }, [exercise, activeLayout, onRestart]);

  // Сброс при смене уровня или раскладки
  useEffect(() => {
    const id = window.setTimeout(() => {
      resetLesson();
    }, 0);
    return () => window.clearTimeout(id);
  }, [level.id, activeLayout, resetLesson]);

  // Завершение урока или проверка зачёта экзамена
  const finishLesson = useCallback(
    (totalCorrect: number, finalErrors: number) => {
      const elapsedMs = Math.max(
        500,
        startTimeRef.current ? performance.now() - startTimeRef.current : 1000
      );
      const finalCpm = Math.round((totalCorrect / (elapsedMs / 1000)) * 60);
      const totalAttempts = totalCorrect + finalErrors;
      const finalAccuracy =
        totalAttempts > 0
          ? Math.round((totalCorrect / totalAttempts) * 100)
          : 100;

      if (isExamLevel) {
        const minAccuracy = level.minAccuracy ?? 92;
        const minCpm = level.minCpm ?? 0;
        const passed = finalAccuracy >= minAccuracy && finalCpm >= minCpm;
        setExamOutcome({
          passed,
          accuracy: finalAccuracy,
          cpm: finalCpm,
          errors: finalErrors,
          minAccuracy,
          minCpm,
        });
        if (passed) {
          soundSynth.playSuccess();
          onSolved({
            chars: totalCorrect,
            errors: finalErrors,
            timeMs: elapsedMs,
          });
        } else {
          soundSynth.playError();
        }
        return;
      }

      soundSynth.playSuccess();
      onSolved({
        chars: totalCorrect,
        errors: finalErrors,
        timeMs: elapsedMs,
      });
    },
    [isExamLevel, level.minAccuracy, level.minCpm, onSolved]
  );

  // Живой подсчёт скорости
  useEffect(() => {
    if (
      typingMode === "inspector" ||
      showFreeSpeedTest ||
      isSolved ||
      examOutcome !== null ||
      cursorIndex === 0 ||
      startTimeRef.current === null
    ) {
      return;
    }
    const id = window.setInterval(() => {
      if (startTimeRef.current === null) return;
      const sec = Math.max(0.5, (performance.now() - startTimeRef.current) / 1000);
      setCpm(Math.round((cursorIndex / sec) * 60));
    }, 250);
    return () => window.clearInterval(id);
  }, [typingMode, showFreeSpeedTest, isSolved, examOutcome, cursorIndex]);

  // Слушатель клавиатуры для всех 3 режимов (кроме свободного SpeedTestView)
  useEffect(() => {
    if (showFreeSpeedTest && typingMode !== "inspector") return;
    if (showWarmup && typingMode !== "inspector") return;

    const triggerWrong = () => {
      setErrors((prev) => prev + 1);
      setWrongFlash(true);
      soundSynth.playError();
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setWrongFlash(false);
      }, 240);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }

      setLocalPressedCodes((prev) => {
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });
      if (typeof e.getModifierState === "function") {
        setCapsLockActive(e.getModifierState("CapsLock"));
      }

      // ===== РЕЖИМ 3: «Что за клавиша?» =====
      if (typingMode === "inspector") {
        if (
          e.code === "Space" ||
          e.code === "Tab" ||
          e.code.startsWith("Arrow")
        ) {
          e.preventDefault();
        }
        setInspectedCode(e.code);
        setSelectedShortcutIdx(null);
        soundSynth.playKeyClick();
        return;
      }

      if (isSolved || examOutcome !== null) return;

      // ===== РЕЖИМ УПРАЖНЕНИЙ: ПОСЛЕДОВАТЕЛЬНОСТЬ ФУНКЦИОНАЛЬНЫХ КЛАВИШ =====
      if (exercise.mode === "key_sequence" && exercise.sequence) {
        const currentStep = exercise.sequence[sequenceIndex];
        if (!currentStep) return;

        if (
          e.code === "Tab" ||
          e.code === "Space" ||
          e.code.startsWith("Arrow")
        ) {
          e.preventDefault();
        }
        if (e.repeat) return;

        if (startTimeRef.current === null) {
          startTimeRef.current = performance.now();
          onStartTimer();
        }

        const accepted = [
          currentStep.code,
          ...(currentStep.altCodes ?? []),
        ];
        if (accepted.includes(e.code)) {
          soundSynth.playKeyClick();
          const nextIdx = sequenceIndex + 1;
          setSequenceIndex(nextIdx);
          if (nextIdx >= exercise.sequence.length) {
            finishLesson(exercise.sequence.length, errors);
          }
        } else {
          triggerWrong();
        }
        return;
      }

      // ===== РЕЖИМ: BACKSPACE FIX =====
      if (exercise.mode === "backspace_fix") {
        if (e.key === "Backspace") {
          e.preventDefault();
          if (startTimeRef.current === null) {
            startTimeRef.current = performance.now();
            onStartTimer();
          }
          soundSynth.playKeyClick();
          const nextBuf = backspaceBuffer.slice(0, -1);
          setBackspaceBuffer(nextBuf);
          if (nextBuf === targetText) {
            finishLesson(targetText.length, errors);
          }
        } else if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
          e.preventDefault();
          triggerWrong();
        }
        return;
      }

      // ===== РЕЖИМ: CAPS LOCK WORD =====
      if (exercise.mode === "capslock_word") {
        if (e.code === "CapsLock") {
          const nextCaps =
            typeof e.getModifierState === "function"
              ? e.getModifierState("CapsLock")
              : !capsLockActive;
          setCapsLockActive(nextCaps);
          soundSynth.playKeyClick();
          if (cursorIndex >= targetText.length && !nextCaps) {
            finishLesson(targetText.length, errors);
          }
          return;
        }
      }

      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (
        e.key === "Shift" ||
        e.key === "Control" ||
        e.key === "Alt" ||
        e.key === "Meta" ||
        e.key === "CapsLock" ||
        e.key === "Tab" ||
        e.key === "Escape"
      ) {
        return;
      }

      if (e.key === "Backspace") {
        e.preventDefault();
        if (cursorIndex > 0) {
          setCursorIndex((i) => Math.max(0, i - 1));
          soundSynth.playKeyClick();
        }
        return;
      }

      const expectedChar = targetText[cursorIndex];
      if (!expectedChar) return;

      const typedChar = e.key === "Enter" ? "\n" : e.key;
      if (typedChar !== "\n" && typedChar.length !== 1) return;

      e.preventDefault();

      if (startTimeRef.current === null) {
        startTimeRef.current = performance.now();
        onStartTimer();
      }

      // Проверка неверной раскладки RU/EN
      if (
        expectedChar !== " " &&
        expectedChar !== "\n" &&
        ((activeLayout === "RU" && LATIN_RE.test(typedChar)) ||
          (activeLayout === "EN" && CYRILLIC_RE.test(typedChar)))
      ) {
        setLayoutWarning(activeLayout);
        triggerWrong();
        return;
      }

      setLayoutWarning(null);

      if (typedChar === expectedChar) {
        recordKeyStats(activeLayout, { [expectedChar]: { hits: 1, misses: 0 } });
        soundSynth.playKeyClick();
        const nextIdx = cursorIndex + 1;
        setCursorIndex(nextIdx);
        if (nextIdx >= targetText.length) {
          if (exercise.mode === "capslock_word" && capsLockActive) {
            // Ждём выключения Caps Lock
            return;
          }
          finishLesson(targetText.length, errors);
        }
      } else {
        recordKeyStats(activeLayout, { [expectedChar]: { hits: 0, misses: 1 } });
        triggerWrong();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setLocalPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [
    typingMode,
    showFreeSpeedTest,
    showWarmup,
    recordKeyStats,
    isSolved,
    examOutcome,
    exercise,
    sequenceIndex,
    backspaceBuffer,
    targetText,
    cursorIndex,
    capsLockActive,
    activeLayout,
    errors,
    onStartTimer,
    finishLesson,
  ]);

  // Подсказка текущей целевой клавиши (для курсов)
  const expectedHint: ExpectedKeyHint | null = useMemo(() => {
    if (typingMode === "inspector" || isSolved || examOutcome !== null) {
      return null;
    }
    if (exercise.mode === "key_sequence" && exercise.sequence) {
      const step = exercise.sequence[sequenceIndex];
      if (!step) return null;
      return {
        code: step.code,
        finger: step.finger,
        needsShift: false,
        shiftCode: null,
      };
    }
    if (exercise.mode === "backspace_fix") {
      return {
        code: "Backspace",
        finger: "rp",
        needsShift: false,
        shiftCode: null,
      };
    }
    if (exercise.mode === "capslock_word") {
      if (cursorIndex === 0 && !capsLockActive) {
        return {
          code: "CapsLock",
          finger: "lp",
          needsShift: false,
          shiftCode: null,
        };
      }
      if (cursorIndex >= targetText.length && capsLockActive) {
        return {
          code: "CapsLock",
          finger: "lp",
          needsShift: false,
          shiftCode: null,
        };
      }
    }
    const ch = targetText[cursorIndex];
    return ch ? findKeyForChar(ch, activeLayout) : null;
  }, [
    typingMode,
    isSolved,
    examOutcome,
    exercise,
    sequenceIndex,
    cursorIndex,
    capsLockActive,
    targetText,
    activeLayout,
  ]);

  const encyclopediaEntry = useMemo(
    () => lookupKeyEncyclopedia(inspectedCode, selectedLayout),
    [inspectedCode, selectedLayout]
  );

  // Клавиши, подходящие под фильтр категории и поисковый запрос
  const matchingCodes = useMemo(() => {
    const found = searchKeyCodes(keyQuery, selectedLayout);
    return new Set(
      [...found].filter((code) => matchesKeyFilter(code, keyFilter))
    );
  }, [keyQuery, keyFilter, selectedLayout]);
  const isKeyFiltering = keyFilter !== "all" || keyQuery.trim() !== "";

  const pickInspectedKey = (code: string) => {
    setInspectedCode(code);
    setSelectedShortcutIdx(null);
    soundSynth.playKeyClick();
  };

  const activeShortcut =
    typingMode === "inspector" && selectedShortcutIdx !== null
      ? (encyclopediaEntry.shortcuts[selectedShortcutIdx] ?? null)
      : null;

  // Какие пальцы подсвечивать на SVG-руках
  const activeFingers: FingerId[] = useMemo(() => {
    if (typingMode === "inspector") {
      return [encyclopediaEntry.finger];
    }
    if (hideHints) return [];
    return getActiveFingers(expectedHint);
  }, [typingMode, encyclopediaEntry.finger, hideHints, expectedHint]);

  const handKeyLabels = useMemo(() => {
    if (typingMode === "inspector") {
      return {
        [encyclopediaEntry.finger]: keyLabel(inspectedCode, selectedLayout),
      };
    }
    if (hideHints || reducedHints) return {};
    return fingerKeyLabels(expectedHint, activeLayout);
  }, [
    typingMode,
    encyclopediaEntry.finger,
    inspectedCode,
    selectedLayout,
    hideHints,
    reducedHints,
    expectedHint,
    activeLayout,
  ]);

  const totalAttempts =
    (exercise.mode === "key_sequence" ? sequenceIndex : cursorIndex) + errors;
  const accuracy =
    totalAttempts > 0
      ? Math.round(
          (((exercise.mode === "key_sequence" ? sequenceIndex : cursorIndex) /
            totalAttempts) *
            100)
        )
      : 100;

  // Начали печатать, а клавиатура не помещается — подвигаем экран к строке ввода
  const started = cursorIndex > 0 || sequenceIndex > 0;
  useEffect(() => {
    const board = boardRef.current;
    if (!started || !board) return;
    if (board.getBoundingClientRect().bottom <= window.innerHeight) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    textRef.current?.scrollIntoView({
      block: "start",
      behavior: calm ? "auto" : "smooth",
    });
  }, [started]);

  const isTargetKey = (key: VirtualKeyDef): boolean => {
    if (typingMode === "inspector") {
      if (key.code === inspectedCode) return true;
      if (activeShortcut && activeShortcut.codes.includes(key.code)) {
        return true;
      }
      return false;
    }
    if (hideHints || reducedHints || !expectedHint) return false;
    if (key.code === expectedHint.code) return true;
    if (expectedHint.needsShift && expectedHint.shiftCode === key.code) {
      return true;
    }
    return false;
  };

  return (
    <section className="flex flex-col gap-3">
      {/* Крупные вкладки режимов: сразу видно, где что */}
      <div
        role="tablist"
        aria-label="Режимы модуля Печать"
        className="grid grid-cols-2 gap-2 lg:grid-cols-4"
      >
        {HUB_CARDS.map(({ id, label, hint }) => {
          const active =
            id === "speed"
              ? showFreeSpeedTest && typingMode !== "inspector"
              : typingMode === id && (id === "inspector" || !showFreeSpeedTest);
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setShowWarmup(false);
                if (id === "speed") {
                  if (typingMode === "inspector") setTypingMode("touch");
                  setShowFreeSpeedTest(true);
                  return;
                }
                setShowFreeSpeedTest(false);
                setTypingMode(id);
              }}
              className={cn(
                "cursor-pointer rounded-lg px-4 py-2.5 text-left transition-colors",
                active
                  ? "bg-accent text-white"
                  : "bg-surface-hover text-text-primary hover:bg-border-subtle"
              )}
            >
              <span className="block text-base font-bold leading-tight">{label}</span>
              <span
                className={cn(
                  "mt-0.5 block text-sm leading-tight",
                  active ? "text-white" : "text-text-secondary"
                )}
              >
                {hint}
              </span>
            </button>
          );
        })}
      </div>

      {/* Строка настроек: раскладка, скорость, меню. У теста скорости свой выбор языка */}
      {!(showFreeSpeedTest && typingMode !== "inspector") && (
      <div className="flex flex-wrap items-center justify-end gap-2 px-1">
        {/* Единая компактная панель статусов */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Переключатель RU / EN */}
          <div className="inline-flex rounded-md border border-border-subtle bg-bg-elevated p-0.5">
            {(["RU", "EN"] as const).map((lang) => {
              const disabled =
                typingMode !== "inspector" &&
                Boolean(exercise.forcedLayout && exercise.forcedLayout !== lang);
              const active =
                (typingMode === "inspector" ? selectedLayout : activeLayout) ===
                lang;
              return (
                <button
                  key={lang}
                  type="button"
                  disabled={disabled}
                  onClick={() => setSelectedLayout(lang)}
                  className={cn(
                    "cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    active
                      ? "bg-accent text-white"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  {lang}
                </button>
              );
            })}
          </div>

          {capsLockActive && (
            <span className="rounded-md border border-warning/40 bg-warning/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-warning">
              CAPS
            </span>
          )}

          {typingMode !== "inspector" && (
            <>
              <span
                className="inline-flex items-center gap-2 rounded-md bg-bg-elevated px-2 py-1 font-mono text-[11px] text-text-secondary tabular-nums"
                title="Скорость и точность в этом уроке"
              >
                <span>
                  <strong className="text-text-primary">{cpm}</strong> букв/мин
                </span>
                <span className={cn("font-semibold", accuracy >= 94 ? "text-success" : "text-text-primary")}>
                  {accuracy}%
                </span>
              </span>

              <ToolbarMoreMenu
                showFingerZones={showFingerZones}
                onToggleFingerZones={toggleFingerZones}
                showWarmup={showWarmup}
                onToggleWarmup={() => setShowWarmup((v) => !v)}
              />
            </>
          )}
        </div>
      </div>
      )}

      {/* Свободный тест скорости внутри вкладки «Слепая печать» */}
      {typingMode !== "inspector" && showFreeSpeedTest ? (
        <SpeedTestView />
      ) : showWarmup && typingMode !== "inspector" ? (
        <WarmupView layout={activeLayout} onClose={() => setShowWarmup(false)} />
      ) : (
        <>
          {/* ===== ЦЕНТРАЛЬНАЯ ОБЛАСТЬ ===== */}
          {typingMode === "inspector" ? (
            /* РЕЖИМ 3: Интерактивный справочник «Что за клавиша?» */
            <>
            <KeyFinder
              filter={keyFilter}
              onFilterChange={setKeyFilter}
              query={keyQuery}
              onQueryChange={setKeyQuery}
              layout={selectedLayout}
              matchingCodes={matchingCodes}
              selectedCode={inspectedCode}
              onPick={pickInspectedKey}
            />
            <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-border-subtle bg-bg-card p-4 lg:grid-cols-[1.25fr_1fr]">
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold tracking-tight text-text-primary sm:text-lg">
                    {encyclopediaEntry.title}
                  </h2>
                  <span className="rounded-md border border-border-subtle bg-bg-elevated px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                    {encyclopediaEntry.category}
                  </span>
                </div>

                <dl className="grid grid-cols-1 gap-2 text-xs leading-relaxed">
                  <div className="rounded-lg border border-border-subtle bg-bg-elevated/70 px-3 py-2">
                    <dt className="text-[10.5px] font-semibold text-text-muted">
                      Что делает
                    </dt>
                    <dd className="mt-0.5 text-[13px] text-text-primary">
                      {encyclopediaEntry.whatItDoes}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-border-subtle bg-bg-elevated/70 px-3 py-2">
                    <dt className="text-[10.5px] font-semibold text-text-muted">
                      Пример в жизни
                    </dt>
                    <dd className="mt-0.5 text-[13px] text-text-secondary">
                      {encyclopediaEntry.lifeExample}
                    </dd>
                  </div>

                  <div className="rounded-lg border border-border-subtle bg-bg-elevated/70 px-3 py-2">
                    <dt className="flex items-center justify-between text-[10.5px] font-semibold text-text-muted">
                      <span>Как нажимать</span>
                      <span className="normal-case font-medium text-text-secondary">
                        {encyclopediaEntry.handLabel} ·{" "}
                        {encyclopediaEntry.fingerLabel}
                      </span>
                    </dt>
                    <dd className="mt-0.5 text-[13px] text-text-secondary">
                      {encyclopediaEntry.howToPress}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Полезные сочетания (кликабельные — подсвечивают клавиши на схеме) */}
              <div className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-bg-elevated p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-text-muted">
                    Полезные сочетания
                  </span>
                  <span className="text-[10.5px] text-text-faint">
                    нажми, чтобы подсветить
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  {encyclopediaEntry.shortcuts.map((sc, idx) => {
                    const isSelected = selectedShortcutIdx === idx;
                    return (
                      <button
                        key={sc.combo}
                        type="button"
                        onClick={() =>
                          setSelectedShortcutIdx((cur) =>
                            cur === idx ? null : idx
                          )
                        }
                        className={cn(
                          "flex w-full cursor-pointer flex-col gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors",
                          isSelected
                            ? "border-accent bg-bg-card text-text-primary"
                            : "border-border-subtle bg-bg-card/70 text-text-secondary hover:border-border-strong hover:text-text-primary"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <kbd className="rounded border border-border-strong bg-bg-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary">
                            {sc.combo}
                          </kbd>
                          {isSelected && (
                            <span className="text-[10px] font-semibold text-accent-soft">
                              Показано на схеме
                            </span>
                          )}
                        </div>
                        <span className="text-xs leading-snug text-text-secondary">
                          {sc.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            </>
          ) : examOutcome ? (
            /* Итоговая карточка экзамена (Зачёт / Пересдача) */
            <div
              className={cn(
                "flex flex-col items-center gap-3 rounded-xl border p-5 text-center",
                examOutcome.passed
                  ? "border-success/50 bg-success/[0.06]"
                  : "border-error/40 bg-error/[0.05]"
              )}
            >
              <div className="flex items-center gap-2 text-base font-bold text-text-primary">
                {examOutcome.passed ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-success" />
                    <span>Экзамен сдан — зачёт!</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-error" />
                    <span>Попробуй ещё раз — нужна пересдача</span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
                <span className="rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5">
                  Точность:{" "}
                  <strong
                    className={
                      examOutcome.accuracy >= examOutcome.minAccuracy
                        ? "text-success"
                        : "text-error"
                    }
                  >
                    {examOutcome.accuracy}%
                  </strong>{" "}
                  <span className="text-text-muted">
                    (нужно ≥ {examOutcome.minAccuracy}%)
                  </span>
                </span>

                {examOutcome.minCpm > 0 && (
                  <span className="rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5">
                    Скорость:{" "}
                    <strong
                      className={
                        examOutcome.cpm >= examOutcome.minCpm
                          ? "text-success"
                          : "text-error"
                      }
                    >
                      {examOutcome.cpm} букв/мин
                    </strong>{" "}
                    <span className="text-text-muted">
                      (нужно ≥ {examOutcome.minCpm})
                    </span>
                  </span>
                )}

                <span className="rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5">
                  Ошибок: <strong>{examOutcome.errors}</strong>
                </span>
              </div>

              {!examOutcome.passed && (
                <div
                  role="note"
                  className="w-full max-w-xl rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-left"
                >
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-warning">
                    <Lightbulb className="h-4 w-4" />
                    <span>Что делать, чтобы сдать</span>
                  </div>
                  <ul className="flex list-disc flex-col gap-1 pl-4 text-[13px] leading-snug text-text-primary">
                    {getExamAdvice(examOutcome, {
                      typingTrack: level.typingTrack,
                      isSequence: exercise.mode === "key_sequence",
                    }).map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}

              {!examOutcome.passed && (
                <button
                  type="button"
                  onClick={resetLesson}
                  className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Пересдать экзамен
                </button>
              )}
            </div>
          ) : (
            /* Рабочее поле ввода (стандартный текст / Backspace / CapsLock / последовательность клавиш) */
            <div
              ref={textRef}
              className={cn(
                "scroll-mt-3 flex flex-col items-center gap-2.5 rounded-xl border bg-bg-card px-5 py-4 transition-colors",
                wrongFlash ? "border-error/70" : "border-border-subtle"
              )}
            >
              {/* Индикатор экзамена или предупреждение о раскладке */}
              {layoutWarning && (
                <div className="inline-flex items-center gap-1.5 rounded-md border border-warning/40 bg-warning/10 px-2.5 py-1 text-xs font-medium text-warning">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Переключи раскладку на {layoutWarning} (Alt + Shift или Win
                    + Пробел)
                  </span>
                </div>
              )}

              {isExamLevel && !layoutWarning && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 px-3 py-0.5 text-[11px] font-semibold text-warning">
                  <Award className="h-3.5 w-3.5" />
                  <span>
                    Экзамен без подсказок · точность ≥ {level.minAccuracy ?? 92}%
                    {level.minCpm ? ` · скорость ≥ ${level.minCpm} букв/мин` : ""}
                  </span>
                </div>
              )}

              {/* Вариант А: последовательность функциональных клавиш */}
              {exercise.mode === "key_sequence" && exercise.sequence ? (
                <div className="flex flex-col items-center gap-3 py-1">
                  <div className="text-sm font-medium text-text-primary">
                    {exercise.sequence[sequenceIndex]?.prompt ?? "Готово!"}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {exercise.sequence.map((step, idx) => {
                      const done = idx < sequenceIndex;
                      const current = idx === sequenceIndex;
                      return (
                        <div
                          key={`${step.code}-${idx}`}
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold transition-all",
                            done &&
                              "border-success/50 bg-success/12 text-success",
                            current &&
                              "border-accent bg-accent text-white",
                            !done &&
                              !current &&
                              "border-border-subtle bg-bg-elevated text-text-muted"
                          )}
                        >
                          {done && <Check className="h-3.5 w-3.5" />}
                          <span>{step.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : exercise.mode === "backspace_fix" ? (
                /* Вариант Б: Backspace Fix */
                <div className="flex items-center gap-1 py-1 font-mono text-3xl font-semibold">
                  <span className="text-text-primary">{backspaceBuffer}</span>
                  <span className="inline-block h-8 w-[2px] animate-pulse bg-accent" />
                </div>
              ) : (
                /* Вариант В: Стандартный / CapsLock набор текста — крупно, как на Monkeytype:
                   слова не рвутся при переносе, курсор — тонкая черта перед буквой */
                <div className="w-full max-w-[900px] select-none py-2 text-center font-mono text-[28px] leading-[1.6] sm:text-[34px]">
                  {segmentText(targetText).map((seg) => {
                    const renderChar = (char: string, idx: number) => {
                      const isTyped = idx < cursorIndex;
                      const isCurrent = idx === cursorIndex;
                      return (
                        <span
                          key={idx}
                          className={cn(
                            "relative rounded-[3px] transition-colors",
                            isTyped && "text-text-primary",
                            !isTyped && !isCurrent && "text-text-faint",
                            isCurrent &&
                              (wrongFlash
                                ? "bg-error/25 text-error"
                                : "bg-accent/15 text-text-primary")
                          )}
                        >
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                "absolute -left-[2px] top-[12%] h-[76%] w-[3px] animate-pulse rounded-full",
                                wrongFlash ? "bg-error" : "bg-accent"
                              )}
                            />
                          )}
                          {char}
                        </span>
                      );
                    };
                    if (seg.kind === "newline") {
                      const isTyped = seg.index < cursorIndex;
                      const isCurrent = seg.index === cursorIndex;
                      return (
                        <span key={seg.index}>
                          <span
                            className={cn(
                              "mx-1 inline-flex items-center rounded px-1.5 align-middle text-base font-semibold",
                              isTyped && "text-success",
                              isCurrent && "bg-accent text-white",
                              !isTyped && !isCurrent && "text-text-faint"
                            )}
                          >
                            ↵
                          </span>
                          <br />
                        </span>
                      );
                    }
                    if (seg.kind === "space") return renderChar(" ", seg.index);
                    return (
                      <span key={`w${seg.start}`} className="whitespace-nowrap">
                        {[...seg.text].map((ch, k) => renderChar(ch, seg.start + k))}
                      </span>
                    );
                  })}
                </div>
              )}

              {exercise.mode === "capslock_word" &&
                cursorIndex >= targetText.length &&
                capsLockActive && (
                  <span className="text-xs font-medium text-warning">
                    Отлично! Теперь выключи Caps Lock, чтобы завершить урок.
                  </span>
                )}
            </div>
          )}

          {/* ===== ВИРТУАЛЬНАЯ КЛАВИАТУРА + КОМПАКТНЫЕ ПРОПОРЦИОНАЛЬНЫЕ РУКИ ===== */}
          <div
            ref={boardRef}
            className="@container rounded-xl border border-border-subtle bg-bg-card px-3 py-3"
          >
           <div className="flex flex-col items-center gap-3 @min-[1000px]:flex-row @min-[1000px]:justify-center">
            {!hideHints && (
              <HandsGuide
                side="left"
                activeFingers={activeFingers}
                fingerKeys={handKeyLabels}
                className="hidden min-w-0 max-w-[190px] flex-1 @min-[1000px]:block"
              />
            )}
            {/* Клавиатура */}
            <div className="flex w-full flex-col items-center gap-1 overflow-x-auto pb-0.5 @min-[1000px]:w-auto @min-[1000px]:shrink-0">
              {KEYBOARD_ROWS.map((row, rIdx) => (
                <div key={rIdx} className="flex items-center gap-1">
                  {row.map((key) => {
                    const layoutForKey =
                      typingMode === "inspector" ? selectedLayout : activeLayout;
                    const label =
                      layoutForKey === "RU" ? key.ru : key.en;
                    const pressed = localPressedCodes.has(key.code);
                    const target = isTargetKey(key);
                    const fingerMeta = FINGER_META[key.finger];
                    // В режиме «Что за клавиша?» убираем радугу зон — спокойная однотонная клавиатура
                    const showZone =
                      typingMode !== "inspector" &&
                      showFingerZones &&
                      !hideHints &&
                      !reducedHints &&
                      !target &&
                      !pressed;

                    return (
                      <button
                        key={key.code}
                        type="button"
                        onClick={() => {
                          if (typingMode === "inspector") {
                            setInspectedCode(key.code);
                            setSelectedShortcutIdx(null);
                            soundSynth.playKeyClick();
                          }
                        }}
                        className={cn(
                          "relative flex h-9 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-all select-none sm:h-10",
                          key.widthClass ?? "w-9 sm:w-10",
                          typingMode === "inspector" && "cursor-pointer",
                          typingMode === "inspector" &&
                            isKeyFiltering &&
                            !matchingCodes.has(key.code) &&
                            "opacity-30",
                          pressed &&
                            "translate-y-[1px] border-text-primary bg-text-primary text-bg-card",
                          !pressed &&
                            target &&
                            typingMode === "inspector" &&
                            "border-accent bg-accent text-white shadow-card",
                          !pressed &&
                            target &&
                            typingMode !== "inspector" &&
                            cn(
                              "ring-2 text-text-primary",
                              fingerMeta.targetClass
                            ),
                          !pressed &&
                            !target &&
                            showZone &&
                            fingerMeta.zoneClass,
                          !pressed &&
                            !target &&
                            !showZone &&
                            "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary"
                        )}
                      >
                        <span>
                          {label.length === 1 ? label.toUpperCase() : label}
                        </span>
                        {key.hasBump && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1 h-[2px] w-3 rounded-full bg-current opacity-60"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            {!hideHints && (
              <HandsGuide
                side="right"
                activeFingers={activeFingers}
                fingerKeys={handKeyLabels}
                className="hidden min-w-0 max-w-[190px] flex-1 @min-[1000px]:block"
              />
            )}

            {/* Узкий экран: обе руки под клавиатурой (на экзаменах скрыты) */}
            {!hideHints && (
              <div className="flex w-full items-center justify-center border-t border-border-subtle/70 pt-2 @min-[1000px]:hidden">
                <HandsGuide
                  activeFingers={activeFingers}
                  fingerKeys={handKeyLabels}
                />
              </div>
            )}
           </div>
          </div>
        </>
      )}
    </section>
  );
}

/** Редкие действия панели «Печать» спрятаны в меню, чтобы панель не была перегружена. */
function ToolbarMoreMenu({
  showFingerZones,
  onToggleFingerZones,
  showWarmup,
  onToggleWarmup,
}: {
  showFingerZones: boolean;
  onToggleFingerZones: () => void;
  showWarmup: boolean;
  onToggleWarmup: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Ещё"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen((v) => !v);
        }}
        className={cn(
          "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border transition-colors",
          open || showWarmup
            ? "border-border-strong bg-surface-hover text-text-primary"
            : "border-border-subtle bg-bg-elevated text-text-muted hover:text-text-primary",
        )}
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 w-60 rounded-lg border border-border-subtle bg-bg-card p-1 shadow-card"
        >
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={showWarmup}
            onClick={() => {
              onToggleWarmup();
              setOpen(false);
            }}
            className={item}
          >
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">Повтор слабых клавиш</span>
            {showWarmup && <Check className="h-3.5 w-3.5 text-success" />}
          </button>
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={showFingerZones}
            onClick={() => {
              onToggleFingerZones();
              setOpen(false);
            }}
            className={item}
          >
            <Palette className="h-3.5 w-3.5 shrink-0" />
            <span className="flex-1">Цветные зоны пальцев</span>
            {showFingerZones && <Check className="h-3.5 w-3.5 text-success" />}
          </button>
        </div>
      )}
    </div>
  );
}
