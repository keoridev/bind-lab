import { useMemo, type ReactNode } from "react";
import { Award, CheckCircle2, RotateCcw, Sparkles, ThumbsUp, Trophy } from "lucide-react";
import type { AchievementItem } from "@/entities/session";
import { cn } from "@/shared/lib";
import type {
  CharBottleneck,
  SpeedDipSummary,
  SpeedRunBadge,
  SpeedStats,
  SpeedTimelinePoint,
} from "../model/speedStats";
import { resultMood, resultMoodKind } from "../model/resultMood";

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

export function SpeedResultCard({
  result,
  unit,
  mistakes,
  isNewRecord,
  currentBestCpm,
  timeline,
  consistency,
  bottlenecks,
  badges,
  unlockedProfileAchievements,
  onRetry,
}: SpeedResultCardProps) {
  const speed = unit === "chars" ? result.charsPerMin : result.wordsPerMin;
  const speedLabel = unit === "chars" ? "знаков в минуту" : "слов в минуту";
  const moodInput = { isNewRecord, accuracy: result.accuracy, consistency, chars: result.chars };
  const mood = resultMood(moodInput);
  const moodKind = resultMoodKind(moodInput);
  const MoodIcon =
    moodKind === "record"
      ? Trophy
      : moodKind === "accuracy"
        ? Sparkles
        : moodKind === "steady"
          ? ThumbsUp
          : moodKind === "good"
            ? CheckCircle2
            : null;
  const weakKeys = bottlenecks.filter((b) => b.mistakes > 0).slice(0, 4);
  const chips = [
    ...unlockedProfileAchievements.map((a) => ({ id: `p-${a.id}`, title: a.title, desc: a.desc })),
    ...badges.filter((b) => b.id !== "new_record").map((b) => ({ id: b.id, title: b.title, desc: b.desc })),
  ].slice(0, 3);

  return (
    <div className="flex flex-col gap-8 py-4" data-testid="speed-result">
      <p
        className="flex items-center justify-center gap-2 text-center text-lg font-semibold text-text-primary"
        data-testid="speed-mood"
      >
        {MoodIcon && (
          <MoodIcon
            className={cn(
              "h-5 w-5 shrink-0",
              moodKind === "record" && "text-warning",
              moodKind === "accuracy" && "text-accent-soft",
              (moodKind === "steady" || moodKind === "good") && "text-success"
            )}
          />
        )}
        <span>{mood}</span>
      </p>

      <div className="grid items-center gap-6 md:grid-cols-[auto_1fr]">
        <div className="flex gap-8 md:flex-col md:gap-4">
          <BigNumber label={speedLabel} value={String(speed)} />
          <BigNumber label="точность" value={`${result.accuracy}%`} />
        </div>
        <TempoChart timeline={timeline} unit={unit} />
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <SmallStat label="время" value={`${result.seconds} сек`} />
        <SmallStat
          label="символы"
          value={
            <>
              {result.chars} <span className="text-text-faint">/</span>{" "}
              <span className={mistakes > 0 ? "text-error" : undefined}>{mistakes}</span>
            </>
          }
          hint="верно / опечатки"
        />
        <SmallStat label="ровность темпа" value={`${consistency}%`} />
        <SmallStat
          label="рекорд"
          value={currentBestCpm ? `${currentBestCpm} букв/мин` : "—"}
          accent={isNewRecord}
        />
      </dl>

      {(weakKeys.length > 0 || chips.length > 0) && (
        <div className="flex flex-col items-center gap-3 text-sm">
          {weakKeys.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-text-secondary">
              <span>Споткнулся на:</span>
              {weakKeys.map((k) => (
                <kbd
                  key={k.char}
                  title={`${k.mistakes} ${k.mistakes === 1 ? "опечатка" : "опечатки"}`}
                  className="min-w-7 rounded-md border border-border-subtle bg-bg-elevated px-2 py-0.5 text-center tabular-nums text-sm font-semibold text-text-primary"
                >
                  {k.label}
                </kbd>
              ))}
            </div>
          )}
          {chips.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              {chips.map((c) => (
                <span
                  key={c.id}
                  title={c.desc}
                  className="inline-flex items-center gap-1.5 rounded-full bg-success/12 px-3 py-1 text-xs font-semibold text-success"
                >
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  <span>{c.title}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onRetry();
          }}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          <RotateCcw className="h-4 w-4" />
          Ещё раз
        </button>
        <span className="text-[11px] text-text-faint">или Tab + Enter</span>
      </div>
    </div>
  );
}

function BigNumber({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-sm text-text-muted">{label}</div>
      <div className="tabular-nums text-5xl leading-tight font-bold text-text-primary tabular-nums">{value}</div>
    </div>
  );
}

function SmallStat({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="text-center" title={hint}>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className={cn("mt-0.5 tabular-nums text-xl font-semibold tabular-nums", accent ? "text-success" : "text-text-primary")}>
        {value}
      </dd>
    </div>
  );
}

const W = 600;
const H = 160;
const PAD = { l: 8, r: 8, t: 12, b: 20 };

/** Плавная линия через точки (Catmull-Rom → кривые Безье). */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0].x},${pts[0].y}`;
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

function TempoChart({ timeline, unit }: { timeline: SpeedTimelinePoint[]; unit: "chars" | "words" }) {
  const chart = useMemo(() => {
    if (timeline.length < 2) return null;
    const values = timeline.map((p) => (unit === "chars" ? p.cpm : p.wpm));
    const max = Math.max(...values, 1) * 1.15;
    const innerW = W - PAD.l - PAD.r;
    const innerH = H - PAD.t - PAD.b;
    const pts = timeline.map((p, i) => ({
      x: PAD.l + (i / (timeline.length - 1)) * innerW,
      y: PAD.t + innerH - (values[i] / max) * innerH,
      errors: p.errors,
      second: p.second,
    }));
    const line = smoothPath(pts);
    const area = `${line} L${pts[pts.length - 1].x},${PAD.t + innerH} L${pts[0].x},${PAD.t + innerH} Z`;
    return { pts, line, area, baseY: PAD.t + innerH };
  }, [timeline, unit]);

  if (!chart) {
    return <div className="flex h-40 items-center justify-center text-sm text-text-faint">Слишком короткий заезд для графика</div>;
  }

  const lastSecond = chart.pts[chart.pts.length - 1].second;
  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-40 w-full" role="img" aria-label="Как менялась скорость во время заезда">
        <line x1={PAD.l} x2={W - PAD.r} y1={chart.baseY} y2={chart.baseY} stroke="var(--bl-border-subtle)" />
        <path d={chart.area} fill="var(--bl-text-primary)" opacity="0.06" />
        <path d={chart.line} fill="none" stroke="var(--bl-text-secondary)" strokeWidth="2.5" strokeLinecap="round" />
        {chart.pts
          .filter((p) => p.errors > 0)
          .map((p) => (
            <circle key={p.x} cx={p.x} cy={p.y} r="3.5" fill="var(--bl-error)" />
          ))}
        <text x={PAD.l} y={H - 4} fontSize="11" fill="var(--bl-text-faint)">
          0 сек
        </text>
        <text x={W - PAD.r} y={H - 4} fontSize="11" fill="var(--bl-text-faint)" textAnchor="end">
          {lastSecond} сек
        </text>
      </svg>
      <figcaption className="mt-1 text-center text-[11px] text-text-faint">
        Линия — твоя скорость по секундам, красные точки — опечатки
      </figcaption>
    </figure>
  );
}
