import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Award,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Target,
  TrendingDown,
  Trophy,
  Zap,
} from "lucide-react";
import type { AchievementItem } from "@/entities/session";
import { cn } from "@/shared/lib";
import { Confetti } from "@/shared/ui";
import type {
  CharBottleneck,
  SpeedDipSummary,
  SpeedRunBadge,
  SpeedStats,
  SpeedTimelinePoint,
} from "../model/speedStats";

interface SpeedResultCardProps {
  result: SpeedStats;
  unit: "chars" | "words";
  mistakes: number;
  isNewRecord: boolean;
  prevBestCpm: number | null;
  currentBestCpm: number | null;
  timeline: SpeedTimelinePoint[];
  consistency: number;
  worstDip: SpeedDipSummary | null;
  bottlenecks: CharBottleneck[];
  badges: SpeedRunBadge[];
  unlockedProfileAchievements: AchievementItem[];
  onRetry: () => void;
}

function getBadgeIcon(id: string) {
  if (id === "new_record") return Trophy;
  if (id === "flawless" || id === "sniper") return Target;
  if (id === "turbo" || id === "lightning" || id === "steady_fast") return Zap;
  if (id === "rhythm") return Activity;
  return Award;
}

function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function SpeedResultCard({
  result,
  unit,
  mistakes,
  isNewRecord,
  prevBestCpm,
  currentBestCpm,
  timeline,
  consistency,
  worstDip,
  bottlenecks,
  badges,
  unlockedProfileAchievements,
  onRetry,
}: SpeedResultCardProps) {
  const [showConfetti, setShowConfetti] = useState(isNewRecord);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!showConfetti) return;
    const id = window.setTimeout(() => setShowConfetti(false), 2600);
    return () => window.clearTimeout(id);
  }, [showConfetti]);

  const speedUnit = unit === "chars" ? "зн/мин" : "слов/мин";
  const avgVal = unit === "chars" ? result.charsPerMin : result.wordsPerMin;
  const recordDeltaCpm =
    isNewRecord && prevBestCpm !== null && prevBestCpm > 0
      ? result.charsPerMin - prevBestCpm
      : null;

  // Подготовка координат SVG-графика
  const W = 620;
  const H = 176;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const seriesValues = timeline.map((pt) =>
    unit === "chars" ? pt.cpm : pt.wpm
  );
  const maxVal = Math.max(
    unit === "chars" ? 120 : 25,
    avgVal * 1.25,
    ...seriesValues
  );
  const ceilMax = Math.ceil(maxVal / (unit === "chars" ? 50 : 10)) * (unit === "chars" ? 50 : 10);

  const getX = (idx: number) =>
    timeline.length <= 1
      ? padL + plotW / 2
      : padL + (idx / (timeline.length - 1)) * plotW;
  const getY = (val: number) =>
    padT + plotH - Math.min(1, Math.max(0, val / ceilMax)) * plotH;

  const linePoints = timeline
    .map((pt, idx) => `${getX(idx).toFixed(1)},${getY(unit === "chars" ? pt.cpm : pt.wpm).toFixed(1)}`)
    .join(" ");

  const areaPath =
    timeline.length >= 2
      ? `M ${getX(0).toFixed(1)},${(padT + plotH).toFixed(1)} L ${timeline
          .map(
            (pt, idx) =>
              `${getX(idx).toFixed(1)},${getY(
                unit === "chars" ? pt.cpm : pt.wpm
              ).toFixed(1)}`
          )
          .join(" L ")} L ${getX(timeline.length - 1).toFixed(1)},${(
          padT + plotH
        ).toFixed(1)} Z`
      : "";

  const avgLineY = getY(avgVal);
  const activePoint =
    hoveredIdx !== null && timeline[hoveredIdx] ? timeline[hoveredIdx] : null;
  const maxBottleneckMs = Math.max(
    450,
    ...bottlenecks.map((b) => b.avgMs)
  );

  return (
    <div
      className="flex flex-col gap-4 rounded-xl border border-border-subtle bg-bg-primary p-5"
      data-testid="speed-result"
    >
      {showConfetti && <Confetti count={40} />}

      {/* 1. Поздравление при рекорде или компактная шапка итога */}
      {isNewRecord ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/[0.08] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/20 text-warning">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
                <Sparkles className="h-4 w-4 text-warning" />
                <span>Поздравляем! Новый личный рекорд!</span>
              </div>
              <p className="mt-0.5 text-xs text-text-secondary">
                {recordDeltaCpm && recordDeltaCpm > 0
                  ? `Ты ускорился на +${recordDeltaCpm} зн/мин по сравнению с прошлым лучшим результатом (${prevBestCpm} → ${result.charsPerMin} зн/мин).`
                  : `Твой первый личный рекорд в этом режиме: ${result.charsPerMin} зн/мин (${result.wordsPerMin} слов/мин).`}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-warning/40 bg-bg-card px-3 py-1.5 text-right font-mono">
            <div className="text-[10px] uppercase tracking-wider text-text-muted">
              Рекорд
            </div>
            <div className="text-sm font-bold text-warning">
              {result.charsPerMin} зн/мин
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle/70 pb-3">
          <div>
            <div className="text-sm font-bold text-text-primary">
              Заезд завершён за{" "}
              <span className="font-mono">{result.seconds.toFixed(1)} сек</span>
            </div>
            <p className="mt-0.5 text-xs text-text-secondary">
              Напечатано{" "}
              <strong className="font-mono text-text-primary">
                {result.chars}
              </strong>{" "}
              {plural(result.chars, "символ", "символа", "символов")} и{" "}
              <strong className="font-mono text-text-primary">
                {result.words}
              </strong>{" "}
              {plural(result.words, "слово", "слова", "слов")} · точность{" "}
              <strong className="font-mono text-text-primary">
                {result.accuracy}%
              </strong>
              {currentBestCpm ? ` · твой рекорд: ${currentBestCpm} зн/мин` : ""}
            </p>
          </div>
          <span className="rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-1 font-mono text-xs text-text-secondary">
            Стабильность: <strong className="text-text-primary">{consistency}%</strong>
          </span>
        </div>
      )}

      {/* 2. Выданные достижения (за заезд + новые достижения профиля) */}
      {(badges.length > 0 || unlockedProfileAchievements.length > 0) && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
            <Award className="h-3.5 w-3.5 text-accent-soft" />
            <span>Полученные достижения</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {unlockedProfileAchievements.map((ach) => (
              <div
                key={`profile-${ach.id}`}
                className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/[0.07] px-3 py-2"
              >
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-text-primary">
                    <span className="truncate">{ach.title}</span>
                    <span className="shrink-0 rounded bg-warning/20 px-1 py-px text-[9px] font-semibold uppercase text-warning">
                      Профиль
                    </span>
                  </div>
                  <div className="text-[11px] leading-snug text-text-secondary">
                    {ach.desc}
                  </div>
                </div>
              </div>
            ))}

            {badges.map((badge) => {
              const Icon = getBadgeIcon(badge.id);
              return (
                <div
                  key={badge.id}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border px-3 py-2",
                    badge.tone === "warning" &&
                      "border-warning/35 bg-warning/[0.06]",
                    badge.tone === "success" &&
                      "border-success/35 bg-success/[0.06]",
                    badge.tone === "accent" &&
                      "border-accent/35 bg-accent/[0.06]"
                  )}
                >
                  <Icon
                    className={cn(
                      "mt-0.5 h-4 w-4 shrink-0",
                      badge.tone === "warning" && "text-warning",
                      badge.tone === "success" && "text-success",
                      badge.tone === "accent" && "text-accent-soft"
                    )}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-text-primary">
                      {badge.title}
                    </div>
                    <div className="text-[11px] leading-snug text-text-secondary">
                      {badge.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. График скорости и просадок + Проблемные клавиши */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.55fr_1fr]">
        {/* График темпа по секундам */}
        <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-bg-card p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-text-primary">
              График темпа и просадок
            </div>
            <div className="font-mono text-[11px] text-text-secondary">
              {activePoint ? (
                <span>
                  Сек <strong className="text-text-primary">{activePoint.second}</strong> ·{" "}
                  <strong className="text-text-primary">
                    {unit === "chars" ? activePoint.cpm : activePoint.wpm} {speedUnit}
                  </strong>
                  {activePoint.errors > 0 && (
                    <span className="ml-1.5 text-error">
                      · опечаток: {activePoint.errors}
                    </span>
                  )}
                </span>
              ) : (
                <span>
                  Средняя: <strong className="text-text-primary">{avgVal} {speedUnit}</strong> · стабильность{" "}
                  <strong className="text-text-primary">{consistency}%</strong>
                </span>
              )}
            </div>
          </div>

          {timeline.length >= 2 ? (
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${W} ${H}`}
                className="h-[168px] w-full select-none"
                role="img"
                aria-label="График скорости печати и просадок по секундам"
              >
                <defs>
                  <linearGradient id="speedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--bl-accent)" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="var(--bl-accent)" stopOpacity="0.02" />
                  </linearGradient>
                </defs>

                {/* Горизонтальная сетка */}
                {[0, 0.5, 1].map((ratio) => {
                  const y = padT + plotH * (1 - ratio);
                  const labelVal = Math.round(ceilMax * ratio);
                  return (
                    <g key={ratio}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={W - padR}
                        y2={y}
                        stroke="var(--bl-border-subtle)"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="10"
                        fill="var(--bl-text-muted)"
                        fontFamily="var(--font-mono)"
                      >
                        {labelVal}
                      </text>
                    </g>
                  );
                })}

                {/* Зоны просадок (подсветка секунд, где скорость ниже 78% средней или были ошибки) */}
                {timeline.map((pt, idx) => {
                  const isDip =
                    (idx > 0 && pt.cpm < result.charsPerMin * 0.78) ||
                    pt.errors > 0;
                  if (!isDip) return null;
                  const x = getX(idx);
                  const stepW =
                    timeline.length > 1 ? plotW / (timeline.length - 1) : 20;
                  return (
                    <rect
                      key={`dip-${pt.second}`}
                      x={Math.max(padL, x - stepW / 2)}
                      y={padT}
                      width={Math.min(stepW, W - padR - Math.max(padL, x - stepW / 2))}
                      height={plotH}
                      fill={
                        pt.errors > 0
                          ? "var(--bl-error)"
                          : "var(--bl-warning)"
                      }
                      fillOpacity={pt.errors > 0 ? "0.11" : "0.08"}
                    />
                  );
                })}

                {/* Пунктирная линия средней скорости */}
                <line
                  x1={padL}
                  y1={avgLineY}
                  x2={W - padR}
                  y2={avgLineY}
                  stroke="var(--bl-text-muted)"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />

                {/* Заливка и кривая скорости */}
                {areaPath && <path d={areaPath} fill="url(#speedAreaGrad)" />}
                <polyline
                  fill="none"
                  stroke="var(--bl-accent)"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={linePoints}
                />

                {/* Точки на графике: красные на секундах с опечатками, акцентная при наведении */}
                {timeline.map((pt, idx) => {
                  const cx = getX(idx);
                  const cy = getY(unit === "chars" ? pt.cpm : pt.wpm);
                  const isHovered = hoveredIdx === idx;
                  const hasErr = pt.errors > 0;
                  if (!hasErr && !isHovered) return null;
                  return (
                    <circle
                      key={`dot-${pt.second}`}
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 5 : Math.min(5.5, 3 + pt.errors * 0.7)}
                      fill={hasErr ? "var(--bl-error)" : "var(--bl-accent)"}
                      stroke="var(--bl-bg-card)"
                      strokeWidth="1.5"
                    />
                  );
                })}

                {/* Метки оси X (секунды) */}
                {timeline.map((pt, idx) => {
                  const step = Math.max(1, Math.ceil(timeline.length / 8));
                  const showLabel =
                    idx === 0 ||
                    idx === timeline.length - 1 ||
                    idx % step === 0;
                  if (!showLabel) return null;
                  return (
                    <text
                      key={`x-${pt.second}`}
                      x={getX(idx)}
                      y={H - 6}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--bl-text-muted)"
                      fontFamily="var(--font-mono)"
                    >
                      {pt.second}с
                    </text>
                  );
                })}

                {/* Невидимые колонки для наведения мышью */}
                {timeline.map((pt, idx) => {
                  const x = getX(idx);
                  const stepW =
                    timeline.length > 1 ? plotW / (timeline.length - 1) : plotW;
                  return (
                    <rect
                      key={`hit-${pt.second}`}
                      x={Math.max(padL, x - stepW / 2)}
                      y={padT}
                      width={stepW}
                      height={plotH}
                      fill="transparent"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="flex h-[120px] items-center justify-center text-xs text-text-muted">
              Слишком короткий заезд для построения графика.
            </div>
          )}

          {/* Вывод по просадке */}
          <div className="flex items-start gap-2 rounded-lg bg-bg-elevated px-3 py-2 text-[11.5px] leading-snug text-text-secondary">
            {worstDip ? (
              <>
                <TrendingDown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-error" />
                <span>
                  Главная просадка на{" "}
                  <strong className="text-text-primary">
                    {worstDip.second}-й сек
                  </strong>
                  : темп упал до{" "}
                  <strong className="font-mono text-text-primary">
                    {unit === "chars" ? worstDip.cpm : worstDip.wpm} {speedUnit}
                  </strong>
                  {worstDip.dropPercent > 0 && ` (−${worstDip.dropPercent}% от среднего)`}
                  {worstDip.errors > 0 &&
                    `, опечаток в этот момент: ${worstDip.errors}`}
                  .
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                <span>
                  Отличный ровный темп — резких просадок по скорости не было!
                </span>
              </>
            )}
          </div>
        </div>

        {/* Проблемные клавиши */}
        <div className="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-bg-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-text-primary">
              Где проседаешь: клавиши
            </span>
            <span className="font-mono text-[11px] text-text-muted">
              опечаток: {mistakes}
            </span>
          </div>

          {bottlenecks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-lg bg-bg-elevated p-4 text-center">
              <CheckCircle2 className="h-5 w-5 text-success" />
              <span className="text-xs font-semibold text-text-primary">
                Слабых клавиш не найдено
              </span>
              <span className="text-[11px] text-text-muted">
                Все буквы нажаты ровно и без задержек.
              </span>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {bottlenecks.map((item) => {
                const barPct = Math.max(
                  14,
                  Math.min(100, Math.round((item.avgMs / maxBottleneckMs) * 100))
                );
                const hasMistakes = item.mistakes > 0;
                return (
                  <li key={item.char} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex min-w-[28px] items-center justify-center rounded-md border px-1.5 py-0.5 font-mono text-[11px] font-bold",
                            hasMistakes
                              ? "border-error/50 bg-error/10 text-error"
                              : "border-border-strong bg-bg-elevated text-text-primary"
                          )}
                        >
                          {item.label}
                        </span>
                        {hasMistakes ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-error">
                            <AlertCircle className="h-3 w-3" />
                            {item.mistakes}{" "}
                            {plural(item.mistakes, "опечатка", "опечатки", "опечаток")}
                          </span>
                        ) : (
                          <span className="text-[11px] text-text-muted">
                            медленнее среднего
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-text-secondary">
                        {item.avgMs} мс
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-elevated">
                      <div
                        style={{ width: `${barPct}%` }}
                        className={cn(
                          "h-full rounded-full",
                          hasMistakes ? "bg-error" : "bg-warning"
                        )}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-auto text-[11px] leading-snug text-text-muted">
            Красные точки на графике — моменты опечаток; полоски справа показывают, какие клавиши тормозят сильнее всего.
          </p>
        </div>
      </div>

      {/* 4. Действия */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Ещё раз
          </button>
          <span className="font-mono text-[11px] text-text-muted">
            Tab + Enter — быстрый повтор
          </span>
        </div>

        <div className="font-mono text-[11px] text-text-muted">
          {result.charsPerMin} зн/мин · {result.wordsPerMin} слов/мин · точность{" "}
          {result.accuracy}%
        </div>
      </div>
    </div>
  );
}
