import { cn } from "@/shared/lib";
import { FINGER_META, type FingerId } from "../model/typingData";

/** Палец левой руки в её собственных координатах (правая рука — зеркальная копия). */
interface FingerShape {
  slot: "pinky" | "ring" | "middle" | "index";
  cx: number;
  top: number;
  width: number;
  tilt: number;
}

const FINGERS: FingerShape[] = [
  { slot: "pinky", cx: 46, top: 64, width: 38, tilt: -9 },
  { slot: "ring", cx: 90, top: 32, width: 41, tilt: -3 },
  { slot: "middle", cx: 134, top: 18, width: 42, tilt: 0 },
  { slot: "index", cx: 178, top: 34, width: 41, tilt: 5 },
];
const FINGER_BASE = 132;

const LEFT_IDS: Record<FingerShape["slot"], FingerId> = { pinky: "lp", ring: "lr", middle: "lm", index: "li" };
const RIGHT_IDS: Record<FingerShape["slot"], FingerId> = { pinky: "rp", ring: "rr", middle: "rm", index: "ri" };

// Ладонь с округлым низом; большой палец растёт из правого нижнего угла
const PALM = "M24 118 Q24 100 44 100 L194 100 Q214 100 214 122 L214 170 Q214 214 168 222 L72 222 Q26 214 24 170 Z";
const THUMB = { x: 186, y: 140, width: 40, height: 96, rotate: -68 };
const OUTLINE = 4;

function color(id: FingerId) {
  return `var(${FINGER_META[id].colorVar})`;
}

function restFill(id: FingerId) {
  return `color-mix(in oklab, ${color(id)} 28%, var(--bl-bg-card))`;
}

interface HandProps {
  side: "left" | "right";
  activeFingers: FingerId[];
  fingerKeys: Partial<Record<FingerId, string>>;
}

function Hand({ side, activeFingers, fingerKeys }: HandProps) {
  const ids = side === "left" ? LEFT_IDS : RIGHT_IDS;
  const thumbActive = activeFingers.includes("thumb");
  const mirror = side === "right" ? "translate(600 0) scale(-1 1)" : undefined;

  const fingers = (mode: "outline" | "fill") =>
    FINGERS.map((f) => {
      const id = ids[f.slot];
      const active = activeFingers.includes(id);
      return (
        <rect
          key={`${mode}-${id}`}
          x={f.cx - f.width / 2}
          y={f.top}
          width={f.width}
          height={FINGER_BASE - f.top + 30}
          rx={f.width / 2}
          transform={`rotate(${f.tilt} ${f.cx} ${FINGER_BASE})${active ? " translate(0 -10)" : ""}`}
          fill={mode === "outline" ? "var(--bl-border-strong)" : active ? color(id) : restFill(id)}
          stroke={mode === "outline" ? "var(--bl-border-strong)" : "none"}
          strokeWidth={mode === "outline" ? OUTLINE * 2 : 0}
        />
      );
    });

  const thumb = (mode: "outline" | "fill") => (
    <rect
      x={THUMB.x}
      y={THUMB.y}
      width={THUMB.width}
      height={THUMB.height}
      rx={THUMB.width / 2}
      transform={`rotate(${THUMB.rotate} ${THUMB.x + THUMB.width / 2} ${THUMB.y + 10})`}
      fill={mode === "outline" ? "var(--bl-border-strong)" : thumbActive ? color("thumb") : restFill("thumb")}
      stroke={mode === "outline" ? "var(--bl-border-strong)" : "none"}
      strokeWidth={mode === "outline" ? OUTLINE * 2 : 0}
    />
  );

  return (
    <g>
      <g transform={mirror}>
        {/* Сначала всё с толстой обводкой, сверху та же форма без обводки → единый силуэт руки */}
        <path d={PALM} fill="var(--bl-border-strong)" stroke="var(--bl-border-strong)" strokeWidth={OUTLINE * 2} strokeLinejoin="round" />
        {fingers("outline")}
        {thumb("outline")}
        <path d={PALM} fill="color-mix(in oklab, var(--bl-text-primary) 7%, var(--bl-bg-card))" />
        {fingers("fill")}
        {thumb("fill")}
      </g>

      {/* Подписи клавиш над поднятыми пальцами — вне зеркала, чтобы текст читался */}
      {FINGERS.map((f) => {
        const id = ids[f.slot];
        const key = fingerKeys[id];
        if (!activeFingers.includes(id) || !key) return null;
        const cx = side === "left" ? f.cx : 600 - f.cx;
        const w = Math.max(34, key.length * 11 + 18);
        return (
          <g key={`label-${id}`}>
            <rect x={cx - w / 2} y={f.top - 50} width={w} height={30} rx={8} fill="var(--bl-bg-card)" stroke={color(id)} strokeWidth={3} />
            <text x={cx} y={f.top - 29} textAnchor="middle" fontSize={16} fontWeight={700} fill="var(--bl-text-primary)">
              {key}
            </text>
          </g>
        );
      })}

      <text x={side === "left" ? 119 : 481} y={180} textAnchor="middle" fontSize={13} fontWeight={600} fill="var(--bl-text-muted)">
        {side === "left" ? "Левая рука" : "Правая рука"}
      </text>
    </g>
  );
}

interface HandsGuideProps {
  activeFingers: FingerId[];
  /** Что подписать над поднятым пальцем: буква или «Shift» */
  fingerKeys?: Partial<Record<FingerId, string>>;
  className?: string;
}

/** Две руки во всю ширину клавиатуры: нужный палец приподнят, залит своим цветом и подписан клавишей. */
export function HandsGuide({ activeFingers, fingerKeys = {}, className }: HandsGuideProps) {
  const description =
    activeFingers.length > 0
      ? activeFingers.map((f) => FINGER_META[f].label).join(" + ")
      : "Пальцы лежат на домашнем ряду";

  return (
    <svg
      viewBox="0 -40 600 280"
      className={cn("h-auto w-full max-w-[760px]", className)}
      role="img"
      aria-label={`Каким пальцем нажимать: ${description}`}
    >
      <Hand side="left" activeFingers={activeFingers} fingerKeys={fingerKeys} />
      <Hand side="right" activeFingers={activeFingers} fingerKeys={fingerKeys} />
    </svg>
  );
}
