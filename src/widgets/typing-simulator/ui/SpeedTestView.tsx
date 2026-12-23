import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Clock, MessageSquareText, RefreshCw, Type } from "lucide-react";
import {
  type AchievementItem,
  computeAchievements,
  computeStreakStats,
  useSessionStore,
} from "@/entities/session";
import { cn, soundSynth } from "@/shared/lib";
import {
  generateSpeedTestText,
  type SpeedTestContent,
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
import { segmentText } from "../model/textSegments";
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

const SETTINGS_KEY = "bindlab-speedtest-settings";

/** Последние выбранные язык и длина теста — чтобы не настраивать каждый раз заново. */
interface SpeedSettings {
  lang: SpeedTestLang;
  format: SpeedTestFormat;
  content: SpeedTestContent;
}

function readSettings(): SpeedSettings {
  const fallback: SpeedSettings = {
    lang: "RU",
    format: { type: "time", value: 30 },
    content: "words",
  };
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null") as unknown;
    if (!raw || typeof raw !== "object") return fallback;
    const r = raw as { lang?: unknown; type?: unknown; value?: unknown; content?: unknown };
    const lang: SpeedTestLang = r.lang === "EN" ? "EN" : "RU";
    const content: SpeedTestContent = r.content === "sentences" ? "sentences" : "words";
    if (r.type === "time" && TIME_OPTIONS.includes(r.value as 15 | 30 | 60)) {
      return { lang, content, format: { type: "time", value: r.value as 15 | 30 | 60 } };
    }
    if (r.type === "words" && WORD_OPTIONS.includes(r.value as 15 | 30 | 50)) {
      return { lang, content, format: { type: "words", value: r.value as 15 | 30 | 50 } };
    }
    return { ...fallback, lang, content };
  } catch {
    return fallback;
  }
}

function writeSettings(lang: SpeedTestLang, format: SpeedTestFormat, content: SpeedTestContent): void {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ lang, type: format.type, value: format.value, content })
    );
  } catch {
    /* приватный режим */
  }
}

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

  const [initialSettings] = useState(readSettings);
  const [lang, setLang] = useState<SpeedTestLang>(initialSettings.lang);
  const [format, setFormat] = useState<SpeedTestFormat>(initialSettings.format);
  const [content, setContent] = useState<SpeedTestContent>(initialSettings.content);

  const [targetText, setTargetText] = useState(() =>
    generateSpeedTestText(
      initialSettings.lang,
      getInitialWordCount(initialSettings.format),
      initialSettings.content
    )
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

  // Рекорды на предложениях хранятся отдельно: текст со знаками печатать медленнее
  const modeKey =
    content === "sentences"
      ? `${lang}-sent-${format.type}-${format.value}`
      : `${lang}-${format.type}-${format.value}`;
  const currentBest = speedTestRecords[modeKey];

  // Прокрутка как на Monkeytype: видно 3 строки, курсор держится на второй
  const textBoxRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const box = textBoxRef.current;
    if (!box) return;
    const caret = box.querySelector<HTMLElement>("[data-caret]");
    const line = parseFloat(getComputedStyle(box).lineHeight) || 0;
    const shift =
      caret && line > 0 ? Math.max(0, Math.floor(caret.offsetTop / line) - 1) * line : 0;
    box.style.transform = `translateY(-${shift}px)`;
  }, [typed, targetText]);

  const resetRun = useCallback(
    (nextLang = lang, nextFormat = format, regenerate = true, nextContent = content) => {
      if (regenerate) {
        setTargetText(
          generateSpeedTestText(nextLang, getInitialWordCount(nextFormat), nextContent)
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
    [lang, format, content]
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

      // Рекорд по-прежнему хранится в «букв/мин» и «слов/мин» (5 знаков = слово)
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
  const speedUnit = unit === "chars" ? "букв/мин" : "слов/мин";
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

  const applySettings = (
    nextLang: SpeedTestLang,
    nextFormat: SpeedTestFormat,
    nextContent: SpeedTestContent = content
  ) => {
    setLang(nextLang);
    setFormat(nextFormat);
    setContent(nextContent);
    writeSettings(nextLang, nextFormat, nextContent);
    resetRun(nextLang, nextFormat, true, nextContent);
  };

  const opt = (active: boolean) =>
    cn(
      "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
      active ? "font-semibold text-text-primary" : "text-text-faint hover:text-text-secondary"
    );
  const divider = <span aria-hidden="true" className="mx-1 h-4 w-px bg-border-subtle" />;
  const lengthOptions = format.type === "time" ? TIME_OPTIONS : WORD_OPTIONS;

  return (
    <div className="flex flex-col gap-6">
      {/* Одна тонкая строка настроек. Выбор запоминается. */}
      <div
        className="mx-auto flex flex-wrap items-center justify-center gap-y-1 rounded-xl bg-bg-elevated/70 px-2 py-1"
        data-testid="speed-settings"
      >
        <div role="group" aria-label="Язык" className="flex">
          {(["RU", "EN"] as const).map((l) => (
            <button key={l} type="button" onClick={(e) => { e.currentTarget.blur(); applySettings(l, format); }} className={opt(lang === l)}>
              {l === "RU" ? "русский" : "english"}
            </button>
          ))}
        </div>
        {divider}
        <div role="group" aria-label="Что печатаем" className="flex">
          <button
            type="button"
            onClick={(e) => { e.currentTarget.blur(); if (content !== "words") applySettings(lang, format, "words"); }}
            className={opt(content === "words")}
          >
            <Type className="h-3.5 w-3.5" /> слова
          </button>
          <button
            type="button"
            onClick={(e) => { e.currentTarget.blur(); if (content !== "sentences") applySettings(lang, format, "sentences"); }}
            className={opt(content === "sentences")}
          >
            <MessageSquareText className="h-3.5 w-3.5" /> предложения
          </button>
        </div>
        {divider}
        <div role="group" aria-label="Тест" className="flex">
          <button
            type="button"
            onClick={(e) => { e.currentTarget.blur(); if (format.type !== "time") applySettings(lang, { type: "time", value: 30 }); }}
            className={opt(format.type === "time")}
          >
            <Clock className="h-3.5 w-3.5" /> на время
          </button>
          <button
            type="button"
            onClick={(e) => { e.currentTarget.blur(); if (format.type !== "words") applySettings(lang, { type: "words", value: 30 }); }}
            className={opt(format.type === "words")}
          >
            <Type className="h-3.5 w-3.5" /> по словам
          </button>
        </div>
        {divider}
        <div role="group" aria-label={format.type === "time" ? "Сколько секунд" : "Сколько слов"} className="flex">
          {lengthOptions.map((v) => (
            <button
              key={v}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                applySettings(lang, format.type === "time" ? { type: "time", value: v as 15 | 30 | 60 } : { type: "words", value: v as 15 | 30 | 50 });
              }}
              className={opt(format.value === v)}
            >
              {v}
            </button>
          ))}
        </div>
        {divider}
        <div role="group" aria-label="Скорость в" className="flex">
          <button type="button" onClick={(e) => { e.currentTarget.blur(); changeUnit("chars"); }} className={opt(unit === "chars")}>
            букв/мин
          </button>
          <button type="button" onClick={(e) => { e.currentTarget.blur(); changeUnit("words"); }} className={opt(unit === "words")}>
            слов/мин
          </button>
        </div>
      </div>

      {layoutWarning && (
        <div className="mx-auto flex items-center gap-2 rounded-xl bg-warning/20 px-4 py-2 text-xs font-semibold text-warning ring-1 ring-warning/50">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Неверная раскладка: переключи на {layoutWarning} (Alt + Shift)</span>
        </div>
      )}

      {!isFinished ? (
        <div className="flex flex-col gap-4 px-2 py-10 sm:px-6">
          {/* Во время печати — только счётчик, остальное не отвлекает */}
          <div className="flex h-7 items-baseline gap-4 font-mono tabular-nums" data-testid="speed-metrics">
            <span className="text-2xl font-bold text-text-primary">
              {format.type === "time" ? remainingTimeSec : `${live.words}/${format.value}`}
            </span>
            {isRunning ? (
              <span className="text-sm text-text-muted">
                {speedValue} {speedUnit} · {showing.accuracy}%
              </span>
            ) : (
              <span className="font-sans text-sm text-text-faint">Начни печатать — время пойдёт само</span>
            )}
          </div>

          {/* Крупный текст как на Monkeytype: слова не рвутся, курсор — тонкая черта */}
          <div className="h-[4.8em] overflow-hidden font-mono text-[28px] leading-[1.6] select-none sm:text-[32px]">
            <div
              ref={textBoxRef}
              className="relative transition-transform duration-150"
            >
            {segmentText(targetText).map((seg) => {
              const renderChar = (ch: string, idx: number) => {
                const isTyped = idx < typed.length;
                const isCurrent = idx === typed.length;
                const isCorrect = isTyped && typed[idx] === ch;
                const isWrong = isTyped && typed[idx] !== ch;
                return (
                  <span
                    key={idx}
                    data-caret={isCurrent ? "" : undefined}
                    className={cn(
                      "relative",
                      isCorrect && "text-text-primary",
                      isWrong && "rounded bg-error/20 text-error",
                      !isTyped && "text-text-faint"
                    )}
                  >
                    {isCurrent && (
                      <span className="absolute -left-[2px] top-[12%] h-[76%] w-[3px] animate-pulse rounded-full bg-accent" />
                    )}
                    {ch === " " && isWrong ? "·" : ch}
                  </span>
                );
              };
              if (seg.kind === "word") {
                return (
                  <span key={`w${seg.start}`} className="whitespace-nowrap">
                    {[...seg.text].map((ch, k) => renderChar(ch, seg.start + k))}
                  </span>
                );
              }
              return renderChar(seg.kind === "space" ? " " : "\n", seg.index);
            })}
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center gap-1 text-[11px] text-text-faint">
            <button
              type="button"
              aria-label="Другой текст"
              title="Другой текст"
              onClick={(e) => {
                e.currentTarget.blur();
                resetRun(lang, format, true);
              }}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <span>Backspace — исправить · Tab + Enter — заново</span>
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
