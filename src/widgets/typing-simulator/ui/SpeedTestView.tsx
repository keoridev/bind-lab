import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import {
  type AchievementItem,
  computeAchievements,
  computeStreakStats,
  useSessionStore,
} from "@/entities/session";
import { cn, soundSynth } from "@/shared/lib";
import {
  generateSpeedTestText,
  type SpeedTestFormat,
  type SpeedTestLang,
} from "../model/wordBank";
import {
  analyzeSpeedTimeline,
  buildSpeedTimeline,
  type CharBottleneck,
  computeCharBottlenecks,
  computeRunAchievements,
  computeSpeedStats,
  type SpeedDipSummary,
  type SpeedKeyEvent,
  type SpeedRunBadge,
  type SpeedStats,
  type SpeedTimelinePoint,
} from "../model/speedStats";
import { SpeedResultCard } from "./SpeedResultCard";

/** В чём показывать скорость: символы или слова. */
type Unit = "chars" | "words";
const UNIT_KEY = "bindlab-speedtest-unit";

function readUnit(): Unit {
  try {
    return localStorage.getItem(UNIT_KEY) === "words" ? "words" : "chars";
  } catch {
    return "chars";
  }
}

const CYRILLIC_RE = /[а-яА-ЯёЁ]/;
const LATIN_RE = /[a-zA-Z]/;

const TIME_OPTIONS: (15 | 30 | 60)[] = [15, 30, 60];
const WORD_OPTIONS: (15 | 30 | 50)[] = [15, 30, 50];

function getInitialWordCount(format: SpeedTestFormat): number {
  if (format.type === "words") return format.value;
  return format.value === 60 ? 140 : 90;
}

interface RunSummaryData {
  stats: SpeedStats;
  isNewRecord: boolean;
  prevBestCpm: number | null;
  timeline: SpeedTimelinePoint[];
  consistency: number;
  worstDip: SpeedDipSummary | null;
  bottlenecks: CharBottleneck[];
  badges: SpeedRunBadge[];
  unlockedProfileAchievements: AchievementItem[];
}

export function SpeedTestView() {
  const saveSpeedTestRecord = useSessionStore((s) => s.saveSpeedTestRecord);
  const recordTypingResult = useSessionStore((s) => s.recordTypingResult);
  const speedTestRecords = useSessionStore((s) => s.speedTestRecords);

  const [lang, setLang] = useState<SpeedTestLang>("RU");
  const [format, setFormat] = useState<SpeedTestFormat>({
    type: "time",
    value: 30,
  });

  const [targetText, setTargetText] = useState(() =>
    generateSpeedTestText("RU", 90)
  );
  const [typed, setTyped] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [layoutWarning, setLayoutWarning] = useState<"RU" | "EN" | null>(null);

  const [elapsedMs, setElapsedMs] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [unit, setUnit] = useState<Unit>(readUnit);
  const [summary, setSummary] = useState<RunSummaryData | null>(null);
  const [tabArmed, setTabArmed] = useState(false);

  const startTimeRef = useRef<number | null>(null);
  const lastKeyTimeRef = useRef<number | null>(null);
  const keyEventsRef = useRef<SpeedKeyEvent[]>([]);
  const typedRef = useRef(typed);
  const targetRef = useRef(targetText);
  const statsRef = useRef({
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    mistakes: 0,
  });

  // Обновляем «живые» значения для обработчиков после коммита, а не во время рендера
  useLayoutEffect(() => {
    typedRef.current = typed;
    targetRef.current = targetText;
    statsRef.current = { totalKeystrokes, correctKeystrokes, mistakes };
  });

  const modeKey = `${lang}-${format.type}-${format.value}`;
  const currentBest = speedTestRecords[modeKey];

  const resetRun = useCallback(
    (nextLang = lang, nextFormat = format, regenerate = true) => {
      if (regenerate) {
        setTargetText(
          generateSpeedTestText(nextLang, getInitialWordCount(nextFormat))
        );
      }
      setTyped("");
      setIsRunning(false);
      setIsFinished(false);
      setLayoutWarning(null);
      setElapsedMs(0);
      setTotalKeystrokes(0);
      setCorrectKeystrokes(0);
      setMistakes(0);
      setSummary(null);
      setTabArmed(false);
      startTimeRef.current = null;
      lastKeyTimeRef.current = null;
      keyEventsRef.current = [];
    },
    [lang, format]
  );

  const finishRun = useCallback(
    (finalElapsedMs: number, finalTyped: string) => {
      setIsRunning(false);
      setIsFinished(true);
      setElapsedMs(finalElapsedMs);

      const {
        totalKeystrokes: tk,
        correctKeystrokes: ck,
        mistakes: mk,
      } = statsRef.current;

      const stats = computeSpeedStats({
        typed: finalTyped,
        target: targetRef.current,
        totalKeystrokes: tk,
        correctKeystrokes: ck,
        elapsedMs: finalElapsedMs,
      });

      // Снимок профиля ДО записи результата, чтобы поймать новые достижения профиля
      const beforeState = useSessionStore.getState();
      const prevBestCpm = beforeState.speedTestRecords[modeKey]?.cpm ?? null;
      const beforeUnlockedIds = new Set(
        computeAchievements({
          completedLevelIds: beforeState.completedLevelIds,
          bestStreak: computeStreakStats(beforeState.activityDates).bestStreak,
          maxCombo: beforeState.maxCombo,
          typingStats: beforeState.typingStats,
          speedTestRecords: beforeState.speedTestRecords,
        })
          .filter((a) => a.unlocked)
          .map((a) => a.id)
      );

      // Рекорд по-прежнему хранится в «зн/мин» и «слов/мин» (5 знаков = слово)
      const safeSec = Math.max(0.5, finalElapsedMs / 1000);
      const wpm = Math.round(stats.chars / 5 / (safeSec / 60));
      const cps = Number((stats.chars / safeSec).toFixed(1));
      const beatRecord = saveSpeedTestRecord(modeKey, {
        wpm,
        cpm: stats.charsPerMin,
        cps,
        accuracy: stats.accuracy,
      });
      const isNewRecord = beatRecord && stats.chars > 0;

      if (stats.chars > 0) {
        recordTypingResult(stats.chars, mk, finalElapsedMs);
        soundSynth.playSuccess();
      }

      // Проверяем, какие глобальные достижения профиля открылись прямо сейчас
      const afterState = useSessionStore.getState();
      const unlockedProfileAchievements = computeAchievements({
        completedLevelIds: afterState.completedLevelIds,
        bestStreak: computeStreakStats(afterState.activityDates).bestStreak,
        maxCombo: afterState.maxCombo,
        typingStats: afterState.typingStats,
        speedTestRecords: afterState.speedTestRecords,
      }).filter((a) => a.unlocked && !beforeUnlockedIds.has(a.id));

      // Аналитика графика темпа, просадок и проблемных клавиш
      const timeline = buildSpeedTimeline(keyEventsRef.current, finalElapsedMs);
      const { consistency, worstDip } = analyzeSpeedTimeline(
        timeline,
        stats.charsPerMin
      );
      const bottlenecks = computeCharBottlenecks(keyEventsRef.current);
      const badges = computeRunAchievements({
        stats,
        mistakes: mk,
        isNewRecord,
        prevBestCpm,
        consistency,
      });

      setSummary({
        stats,
        isNewRecord,
        prevBestCpm,
        timeline,
        consistency,
        worstDip,
        bottlenecks,
        badges,
        unlockedProfileAchievements,
      });
    },
    [modeKey, saveSpeedTestRecord, recordTypingResult]
  );

  // Живой интервал обновления метрик каждые 200 мс
  useEffect(() => {
    if (!isRunning || isFinished) return;

    const id = window.setInterval(() => {
      if (startTimeRef.current === null) return;
      const nowElapsed = performance.now() - startTimeRef.current;

      if (format.type === "time" && nowElapsed >= format.value * 1000) {
        finishRun(format.value * 1000, typedRef.current);
        return;
      }

      setElapsedMs(nowElapsed);
    }, 200);

    return () => window.clearInterval(id);
  }, [isRunning, isFinished, format, finishRun]);

  // Перехват клавиш (печать, Backspace, Tab + Enter для рестарта)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement instanceof HTMLButtonElement) {
        document.activeElement.blur();
      }
      // Быстрый рестарт Tab + Enter
      if (e.code === "Tab") {
        e.preventDefault();
        setTabArmed(true);
        return;
      }
      if (e.code === "Enter" && tabArmed) {
        e.preventDefault();
        resetRun(lang, format, true);
        return;
      }
      if (tabArmed) {
        setTabArmed(false);
      }

      if (isFinished) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === "Backspace") {
        e.preventDefault();
        if (typedRef.current.length > 0) {
          setTyped((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (e.key.length !== 1) return;
      e.preventDefault();

      // Проверка раскладки
      if (lang === "RU" && LATIN_RE.test(e.key)) {
        setLayoutWarning("RU");
        soundSynth.playError();
        return;
      }
      if (lang !== "RU" && CYRILLIC_RE.test(e.key)) {
        setLayoutWarning("EN");
        soundSynth.playError();
        return;
      }
      setLayoutWarning(null);
      soundSynth.playKeyClick(false);

      const now = performance.now();
      // Старт таймера строго с первого нажатия буквы
      if (startTimeRef.current === null) {
        startTimeRef.current = now;
        lastKeyTimeRef.current = now;
        setIsRunning(true);
      }

      const idx = typedRef.current.length;
      if (idx >= targetRef.current.length) return;

      const expectedChar = targetRef.current[idx];
      const isCorrect = e.key === expectedChar;
      const deltaMs =
        lastKeyTimeRef.current !== null ? now - lastKeyTimeRef.current : 180;
      lastKeyTimeRef.current = now;

      keyEventsRef.current.push({
        expected: expectedChar,
        correct: isCorrect,
        deltaMs,
        atMs: now - startTimeRef.current,
      });

      const nextTyped = typedRef.current + e.key;
      setTyped(nextTyped);
      setTotalKeystrokes((n) => n + 1);

      if (isCorrect) {
        setCorrectKeystrokes((n) => n + 1);
      } else {
        setMistakes((m) => m + 1);
        soundSynth.playError();
      }

      // Завершение при допечатывании последнего символа
      if (nextTyped.length >= targetRef.current.length) {
        const finalMs = Math.max(
          500,
          now - (startTimeRef.current ?? now)
        );
        finishRun(finalMs, nextTyped);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFinished, tabArmed, lang, format, resetRun, finishRun]);

  // Живые цифры: скорость в выбранных единицах, время и точность
  const live = useMemo(
    () =>
      computeSpeedStats({
        typed,
        target: targetText,
        totalKeystrokes,
        correctKeystrokes,
        elapsedMs: Math.max(elapsedMs, 500),
      }),
    [typed, targetText, totalKeystrokes, correctKeystrokes, elapsedMs]
  );
  const showing = isFinished && summary ? summary.stats : live;
  const speedValue =
    elapsedMs < 800 && !isFinished
      ? 0
      : unit === "chars"
        ? showing.charsPerMin
        : showing.wordsPerMin;
  const speedUnit = unit === "chars" ? "зн/мин" : "слов/мин";
  const shownSeconds =
    isFinished && summary
      ? summary.stats.seconds
      : Math.round(elapsedMs / 100) / 10;
  const remainingTimeSec =
    format.type === "time"
      ? Math.max(0, Math.ceil(format.value - elapsedMs / 1000))
      : null;

  const changeUnit = (next: Unit) => {
    setUnit(next);
    try {
      localStorage.setItem(UNIT_KEY, next);
    } catch {
      /* приватный режим */
    }
  };

  const pill = (active: boolean) =>
    cn(
      "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
      active
        ? "bg-bg-card font-semibold text-text-primary shadow-card"
        : "text-text-secondary hover:text-text-primary"
    );
  const group =
    "inline-flex items-center gap-0.5 rounded-lg bg-bg-elevated p-0.5";

  return (
    <div className="flex flex-col gap-4">
      {/* Настройки: что печатаем, сколько и в чём считаем */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className={group} role="group" aria-label="Язык">
          {(["RU", "EN"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setLang(l);
                resetRun(l, format, true);
              }}
              className={pill(lang === l)}
            >
              {l === "RU" ? "Русский" : "English"}
            </button>
          ))}
        </div>

        <div className={group} role="group" aria-label="Сколько печатать">
          {TIME_OPTIONS.map((sec) => (
            <button
              key={`t-${sec}`}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                const next: SpeedTestFormat = { type: "time", value: sec };
                setFormat(next);
                resetRun(lang, next, true);
              }}
              className={pill(format.type === "time" && format.value === sec)}
            >
              {sec} сек
            </button>
          ))}
          {WORD_OPTIONS.map((cnt) => (
            <button
              key={`w-${cnt}`}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                const next: SpeedTestFormat = { type: "words", value: cnt };
                setFormat(next);
                resetRun(lang, next, true);
              }}
              className={pill(format.type === "words" && format.value === cnt)}
            >
              {cnt} слов
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted">Скорость в:</span>
          <div className={group} role="group" aria-label="Единицы скорости">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                changeUnit("chars");
              }}
              className={pill(unit === "chars")}
            >
              символах
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                changeUnit("words");
              }}
              className={pill(unit === "words")}
            >
              словах
            </button>
          </div>
        </div>
      </div>

      {layoutWarning && (
        <div className="flex items-center gap-2 rounded-xl bg-warning/20 px-4 py-2 text-xs font-semibold text-warning ring-1 ring-warning/50">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Неверная раскладка: переключите на {layoutWarning} (Alt + Shift)
          </span>
        </div>
      )}

      {/* Три главные цифры */}
      <div className="grid grid-cols-3 gap-3" data-testid="speed-metrics">
        <Metric label="Скорость" value={String(speedValue)} unit={speedUnit} />
        <Metric label="Время" value={shownSeconds.toFixed(1)} unit="сек" />
        <Metric label="Точность" value={`${showing.accuracy}`} unit="%" />
      </div>

      {!isFinished ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-primary p-5">
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span className="font-mono text-sm font-semibold text-text-primary">
              {format.type === "time"
                ? `Осталось ${remainingTimeSec} сек`
                : `${live.words} / ${format.value} слов`}
            </span>
            <span>
              {isRunning
                ? "Идёт замер…"
                : "Начни печатать — время пойдёт само"}
            </span>
          </div>

          <div className="max-h-[170px] overflow-hidden font-mono text-xl leading-[1.75] tracking-wide select-none">
            {targetText.split("").map((ch, idx) => {
              const isTyped = idx < typed.length;
              const isCurrent = idx === typed.length;
              const isCorrect = isTyped && typed[idx] === ch;
              const isWrong = isTyped && typed[idx] !== ch;
              return (
                <span
                  key={idx}
                  className={cn(
                    "relative",
                    isCorrect && "text-text-primary",
                    isWrong && "rounded bg-error/20 text-error",
                    !isTyped && "text-text-faint"
                  )}
                >
                  {isCurrent && (
                    <span className="absolute -left-[1px] top-0.5 h-[1.25em] w-[2px] animate-pulse rounded-full bg-accent" />
                  )}
                  {ch}
                </span>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle/70 pt-2 text-[11px] text-text-muted">
            <span>Backspace — исправить опечатку</span>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                resetRun(lang, format, true);
              }}
              className="inline-flex cursor-pointer items-center gap-1 hover:text-text-primary"
            >
              <RefreshCw className="h-3 w-3" />
              Другой текст
            </button>
          </div>
        </div>
      ) : (
        summary && (
          <SpeedResultCard
            result={summary.stats}
            unit={unit}
            mistakes={mistakes}
            isNewRecord={summary.isNewRecord}
            prevBestCpm={summary.prevBestCpm}
            currentBestCpm={currentBest?.cpm ?? null}
            timeline={summary.timeline}
            consistency={summary.consistency}
            worstDip={summary.worstDip}
            bottlenecks={summary.bottlenecks}
            badges={summary.badges}
            unlockedProfileAchievements={summary.unlockedProfileAchievements}
            onRetry={() => resetRun(lang, format, true)}
          />
        )
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit: string;
}) {
  return (
    <div className="rounded-xl bg-bg-elevated px-4 py-3">
      <div className="text-[11px] text-text-secondary">{label}</div>
      <div className="mt-0.5 font-mono text-2xl font-bold text-text-primary tabular-nums">
        {value}{" "}
        <span className="text-xs font-normal text-text-secondary">{unit}</span>
      </div>
    </div>
  );
}
