import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Code2,
  Gauge,
  RefreshCw,
  RotateCcw,
  Target,
  Trophy,
  Type,
  Zap,
} from "lucide-react";
import { useSessionStore } from "@/entities/session";
import { cn, soundSynth } from "@/shared/lib";
import {
  generateSpeedTestText,
  type SpeedTestFormat,
  type SpeedTestLang,
} from "../model/wordBank";

interface SpeedSample {
  sec: number;
  wpm: number;
  cpm: number;
}

const CYRILLIC_RE = /[а-яА-ЯёЁ]/;
const LATIN_RE = /[a-zA-Z]/;

const TIME_OPTIONS: (15 | 30 | 60)[] = [15, 30, 60];
const WORD_OPTIONS: (15 | 30 | 50)[] = [15, 30, 50];

function getInitialWordCount(format: SpeedTestFormat): number {
  if (format.type === "words") return format.value;
  return format.value === 60 ? 140 : 90;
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
  const [corrections, setCorrections] = useState(0);
  const [speedHistory, setSpeedHistory] = useState<SpeedSample[]>([]);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [tabArmed, setTabArmed] = useState(false);

  const startTimeRef = useRef<number | null>(null);
  const lastSampleSecRef = useRef(0);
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

  const countCorrectChars = useCallback((typedStr: string, targetStr: string) => {
    let correct = 0;
    const len = Math.min(typedStr.length, targetStr.length);
    for (let i = 0; i < len; i++) {
      if (typedStr[i] === targetStr[i]) correct++;
    }
    return correct;
  }, []);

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
      setCorrections(0);
      setSpeedHistory([]);
      setIsNewRecord(false);
      setTabArmed(false);
      startTimeRef.current = null;
      lastSampleSecRef.current = 0;
    },
    [lang, format]
  );

  const finishRun = useCallback(
    (finalElapsedMs: number, finalTyped: string) => {
      setIsRunning(false);
      setIsFinished(true);
      setElapsedMs(finalElapsedMs);

      const safeSec = Math.max(0.5, finalElapsedMs / 1000);
      const correctChars = countCorrectChars(finalTyped, targetRef.current);
      const cps = Number((correctChars / safeSec).toFixed(1));
      const cpm = Math.round((correctChars / safeSec) * 60);
      const wpm = Math.round((correctChars / 5) / (safeSec / 60));
      const { totalKeystrokes: tk, correctKeystrokes: ck, mistakes: mk } =
        statsRef.current;
      const accuracy = tk > 0 ? Math.round((ck / tk) * 100) : 100;

      setSpeedHistory((prev) => {
        const lastSec = Math.max(1, Math.ceil(safeSec));
        if (prev.length === 0 || prev[prev.length - 1].sec < lastSec) {
          return [...prev, { sec: lastSec, wpm, cpm }];
        }
        return prev;
      });

      const beatRecord = saveSpeedTestRecord(modeKey, {
        wpm,
        cpm,
        cps,
        accuracy,
      });
      setIsNewRecord(beatRecord && correctChars > 0);

      if (correctChars > 0) {
        recordTypingResult(correctChars, mk, finalElapsedMs);
        soundSynth.playSuccess();
      }
    },
    [countCorrectChars, modeKey, saveSpeedTestRecord, recordTypingResult]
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

      const wholeSec = Math.floor(nowElapsed / 1000);
      if (wholeSec >= 1 && wholeSec > lastSampleSecRef.current) {
        lastSampleSecRef.current = wholeSec;
        const correctChars = countCorrectChars(
          typedRef.current,
          targetRef.current
        );
        const cpm = Math.round((correctChars / wholeSec) * 60);
        const wpm = Math.round((correctChars / 5) / (wholeSec / 60));
        setSpeedHistory((prev) => [...prev, { sec: wholeSec, wpm, cpm }]);
      }
    }, 200);

    return () => window.clearInterval(id);
  }, [isRunning, isFinished, format, countCorrectChars, finishRun]);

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
          setCorrections((c) => c + 1);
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

      // Старт таймера строго с первого нажатия буквы
      if (startTimeRef.current === null) {
        startTimeRef.current = performance.now();
        setIsRunning(true);
      }

      const idx = typedRef.current.length;
      if (idx >= targetRef.current.length) return;

      const isCorrect = e.key === targetRef.current[idx];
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
          performance.now() - (startTimeRef.current ?? performance.now())
        );
        finishRun(finalMs, nextTyped);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFinished, tabArmed, lang, format, resetRun, finishRun]);

  // Вычисление live-метрик
  const liveMetrics = useMemo(() => {
    const sec = elapsedMs / 1000;
    const correctChars = countCorrectChars(typed, targetText);
    const cps = sec >= 0.2 ? correctChars / sec : 0;
    const cpm = sec >= 0.2 ? Math.round((correctChars / sec) * 60) : 0;
    const wpm = sec >= 0.2 ? Math.round((correctChars / 5) / (sec / 60)) : 0;
    const accuracy =
      totalKeystrokes > 0
        ? Math.round((correctKeystrokes / totalKeystrokes) * 100)
        : 100;
    return { cps, cpm, wpm, accuracy, correctChars };
  }, [elapsedMs, typed, targetText, totalKeystrokes, correctKeystrokes, countCorrectChars]);

  const remainingTimeSec =
    format.type === "time"
      ? Math.max(0, Math.ceil(format.value - elapsedMs / 1000))
      : null;

  const typedWordsCount = typed.trim()
    ? typed.trim().split(/\s+/).length
    : 0;

  // Координаты для линейного SVG-графика скорости
  const chartSvg = useMemo(() => {
    const samples =
      speedHistory.length >= 2
        ? speedHistory
        : [
            { sec: 0, wpm: 0, cpm: 0 },
            { sec: 1, wpm: liveMetrics.wpm, cpm: liveMetrics.cpm },
          ];
    const width = 560;
    const height = 120;
    const padX = 24;
    const padY = 16;
    const maxWpm = Math.max(20, ...samples.map((s) => s.wpm));
    const maxSec = Math.max(1, samples[samples.length - 1].sec);

    const points = samples.map((s) => {
      const x = padX + (s.sec / maxSec) * (width - padX * 2);
      const y = height - padY - (s.wpm / maxWpm) * (height - padY * 2);
      return { x, y, ...s };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
    const areaPath =
      `M ${points[0].x},${height - padY} ` +
      points.map((p) => `L ${p.x},${p.y}`).join(" ") +
      ` L ${points[points.length - 1].x},${height - padY} Z`;

    return { width, height, padX, padY, maxWpm, points, polyline, areaPath };
  }, [speedHistory, liveMetrics.wpm, liveMetrics.cpm]);

  return (
    <div className="flex flex-col gap-3">
      {/* Панель фильтров перед началом печати */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg-elevated px-3.5 py-2 text-xs">
        {/* Язык текста */}
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-bg-primary p-0.5">
          {(
            [
              { id: "RU", label: "Русский (RU)", icon: Type },
              { id: "EN", label: "English (EN)", icon: Type },
              { id: "CODE", label: "Код (HTML/JS)", icon: Code2 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setLang(item.id);
                  resetRun(item.id, format, true);
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors",
                  lang === item.id
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Формат заезда: время или слова */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center gap-0.5 rounded-lg bg-bg-primary p-0.5">
            <Clock className="mx-1.5 h-3.5 w-3.5 text-text-muted" />
            {TIME_OPTIONS.map((sec) => {
              const active = format.type === "time" && format.value === sec;
              return (
                <button
                  key={`t-${sec}`}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    const next: SpeedTestFormat = { type: "time", value: sec };
                    setFormat(next);
                    resetRun(lang, next, true);
                  }}
                  className={cn(
                    "rounded-md px-2 py-1 font-mono transition-colors",
                    active
                      ? "bg-surface-hover text-text-primary"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  {sec} сек
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-0.5 rounded-lg bg-bg-primary p-0.5">
            {WORD_OPTIONS.map((cnt) => {
              const active = format.type === "words" && format.value === cnt;
              return (
                <button
                  key={`w-${cnt}`}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    const next: SpeedTestFormat = { type: "words", value: cnt };
                    setFormat(next);
                    resetRun(lang, next, true);
                  }}
                  className={cn(
                    "rounded-md px-2 py-1 font-mono transition-colors",
                    active
                      ? "bg-surface-hover text-text-primary"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  {cnt} слов
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              resetRun(lang, format, true);
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-surface-hover px-2.5 font-medium text-text-primary transition-colors hover:bg-border-subtle"
          >
            <RefreshCw className="h-3.5 w-3.5 text-accent-soft" />
            <span>Новый текст</span>
          </button>
        </div>
      </div>

      {/* Предупреждение о неверной раскладке */}
      {layoutWarning && (
        <div className="flex items-center gap-2 rounded-xl bg-warning/20 px-4 py-2 text-xs font-semibold text-warning ring-1 ring-warning/50">
          <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
          <span>
            Неверная раскладка: переключите на {layoutWarning} (Alt + Shift)
          </span>
        </div>
      )}

      {/* 4 live-карточки метрик */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl bg-bg-primary px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-text-secondary">
            <Zap className="h-3.5 w-3.5 text-warning" />
            <span>Символов / сек</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-text-primary">
            {liveMetrics.cps.toFixed(1)}{" "}
            <span className="text-xs font-normal text-text-secondary">симв/с</span>
          </div>
        </div>

        <div className="rounded-xl bg-bg-primary px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-text-secondary">
            <Gauge className="h-3.5 w-3.5 text-accent-soft" />
            <span>Слов / мин</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-accent-soft">
            {liveMetrics.wpm}{" "}
            <span className="text-xs font-normal text-text-secondary">WPM</span>
          </div>
        </div>

        <div className="rounded-xl bg-bg-primary px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-text-secondary">
            <Type className="h-3.5 w-3.5 text-topic-windows-ink" />
            <span>Символов / мин</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-text-primary">
            {liveMetrics.cpm}{" "}
            <span className="text-xs font-normal text-text-secondary">зн/мин</span>
          </div>
        </div>

        <div className="rounded-xl bg-bg-primary px-3.5 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-text-secondary">
            <Target className="h-3.5 w-3.5 text-success" />
            <span>Точность</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-success">
            {liveMetrics.accuracy}%
          </div>
        </div>
      </div>

      {/* Область ввода или Экран результатов */}
      {!isFinished ? (
        <div className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-primary p-5">
          <div className="flex items-center justify-between text-xs text-text-secondary">
            <span className="font-mono text-sm font-semibold text-accent-soft">
              {format.type === "time"
                ? `${remainingTimeSec} сек`
                : `${typedWordsCount} / ${format.value} слов`}
            </span>
            <div className="flex items-center gap-3 font-mono text-[11px]">
              {currentBest && (
                <span>
                  Рекорд: <strong className="text-text-primary">{currentBest.wpm} WPM</strong>
                </span>
              )}
              <span>
                {isRunning
                  ? "Идёт замер..."
                  : "Начни печатать — таймер запустится автоматически"}
              </span>
            </div>
          </div>

          {/* Поток текста с каретным курсором */}
          <div className="max-h-[170px] overflow-hidden font-mono text-xl leading-[1.75] tracking-wide select-none">
            {targetText.split("").map((ch, idx) => {
              const isTyped = idx < typed.length;
              const isCurrent = idx === typed.length;
              const isCorrect = isTyped && typed[idx] === ch;
              const isWrong = isTyped && typed[idx] !== ch;
              const display = ch === " " ? " " : ch;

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
                  {display}
                </span>
              );
            })}
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle/70 pt-2 text-[11px] text-text-muted">
            <span>Backspace — исправить опечатку</span>
            <span className={cn(tabArmed && "font-semibold text-accent-soft")}>
              {tabArmed
                ? "Нажми Enter для быстрого рестарта"
                : "Tab + Enter — быстрый рестарт"}
            </span>
          </div>
        </div>
      ) : (
        /* Экран результатов заезда */
        <div className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-primary p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-text-primary">
                Итоги заезда ({lang} ·{" "}
                {format.type === "time"
                  ? `${format.value} сек`
                  : `${format.value} слов`}
                )
              </h3>
              <p className="text-xs text-text-secondary">
                Ошибки: <strong className="font-mono text-error">{mistakes}</strong>{" "}
                · Исправления:{" "}
                <strong className="font-mono text-text-primary">{corrections}</strong>
              </p>
            </div>

            {isNewRecord && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-warning/50 bg-warning/15 px-3 py-1 text-xs font-semibold text-warning">
                <Trophy className="h-3.5 w-3.5" />
                <span>Новый личный рекорд</span>
              </span>
            )}
          </div>

          {/* Линейный SVG-график изменения скорости по секундам */}
          <div className="rounded-lg border border-border-subtle bg-bg-elevated p-3">
            <div className="mb-1 flex items-center justify-between text-[11px] text-text-secondary">
              <span>График скорости по секундам (WPM)</span>
              <span className="font-mono">Пик: {chartSvg.maxWpm} WPM</span>
            </div>
            <svg
              viewBox={`0 0 ${chartSvg.width} ${chartSvg.height}`}
              className="h-28 w-full overflow-visible"
              aria-label="График скорости печати"
            >
              <defs>
                <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--bl-accent)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--bl-accent)" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              <line
                x1={chartSvg.padX}
                y1={chartSvg.height - chartSvg.padY}
                x2={chartSvg.width - chartSvg.padX}
                y2={chartSvg.height - chartSvg.padY}
                stroke="var(--bl-border-subtle)"
                strokeWidth="1"
              />
              <line
                x1={chartSvg.padX}
                y1={chartSvg.padY}
                x2={chartSvg.width - chartSvg.padX}
                y2={chartSvg.padY}
                stroke="var(--bl-border-subtle)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />

              <path d={chartSvg.areaPath} fill="url(#speedGrad)" />
              <polyline
                fill="none"
                stroke="var(--bl-accent-soft)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartSvg.polyline}
              />

              {chartSvg.points.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r="3"
                  fill="var(--bl-text-primary)"
                  stroke="var(--bl-accent)"
                  strokeWidth="1.5"
                />
              ))}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => resetRun(lang, format, true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Повторить заезд</span>
            </button>

            <span className="font-mono text-xs text-text-muted">
              {tabArmed
                ? "Нажми Enter для рестарта"
                : "Подсказка: Tab + Enter для мгновенного повтора"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

