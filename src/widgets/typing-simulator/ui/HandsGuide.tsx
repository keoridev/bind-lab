import { cn } from "@/shared/lib";
import { fingerCaption } from "../model/fingers";
import { FINGER_META, type FingerId } from "../model/typingData";

/**
 * Рука в собственных координатах: левая, пальцы вверх, большой палец справа.
 * Правая рука — зеркальная копия. Пропорции: средний палец самый длинный,
 * указательный и безымянный чуть короче, мизинец самый короткий.
 */
interface FingerShape {
  slot: "pinky" | "ring" | "middle" | "index";
  cx: number;
  baseY: number;
  length: number;
  wBase: number;
  wTip: number;
  /** Небольшой веер пальцев, градусы */
  splay: number;
}

const FINGERS: FingerShape[] = [
  { slot: "pinky", cx: 50, baseY: 134, length: 68, wBase: 30, wTip: 25, splay: -6 },
  { slot: "ring", cx: 82, baseY: 126, length: 92, wBase: 32, wTip: 27, splay: -2 },
  { slot: "middle", cx: 115, baseY: 124, length: 102, wBase: 33, wTip: 28, splay: 0 },
  { slot: "index", cx: 148, baseY: 126, length: 90, wBase: 32, wTip: 27, splay: 3 },
];

const THUMB = { x: 168, y: 192, length: 88, wBase: 40, wTip: 31, rotate: 30 };

const LEFT_IDS: Record<FingerShape["slot"], FingerId> = { pinky: "lp", ring: "lr", middle: "lm", index: "li" };
const RIGHT_IDS: Record<FingerShape["slot"], FingerId> = { pinky: "rp", ring: "rr", middle: "rm", index: "ri" };

// Ладонь с выпуклостью у основания большого пальца и сужением к запястью
const PALM =
  "M34 138 C34 125 43 118 57 117 Q106 109 158 117 C172 119 178 127 179 140 C180 158 186 170 194 184 C200 206 172 226 152 246 L72 246 C52 226 28 206 32 170 Z";

const WIDTH = 470;
const PAD_TOP = 40;
const HEIGHT = 318;

const color = (id: FingerId) => `var(${FINGER_META[id].colorVar})`;
const restFill = (id: FingerId) => `color-mix(in oklab, ${color(id)} 44%, var(--bl-bg-card))`;

function fingerPath(f: { cx: number; baseY: number; length: number; wBase: number; wTip: number }) {
  const top = f.baseY - f.length;
  const r = f.wTip / 2;
  const l = f.cx - f.wBase / 2;
  const rr = f.cx + f.wBase / 2;
  return `M${l} ${f.baseY + 16} L${l} ${f.baseY} L${f.cx - r} ${top + r} A${r} ${r} 0 0 1 ${f.cx + r} ${top + r} L${rr} ${f.baseY} L${rr} ${f.baseY + 16} Z`;
}

interface HandProps {
  side: "left" | "right";
  activeFingers: FingerId[];
  fingerKeys: Partial<Record<FingerId, string>>;
}

function Hand({ side, activeFingers, fingerKeys }: HandProps) {
  const ids = side === "left" ? LEFT_IDS : RIGHT_IDS;
  const thumbActive = activeFingers.includes("thumb");
  const mirror = side === "right" ? `translate(${WIDTH} 0) scale(-1 1)` : undefined;

  return (
    <g>
      <g transform={mirror}>
        {/* Большой палец растёт из бока ладони; ладонь сверху скрывает основание */}
        <g transform={`translate(${THUMB.x} ${THUMB.y}) rotate(${THUMB.rotate})`}>
          <path
            d={fingerPath({ cx: 0, baseY: 0, length: THUMB.length, wBase: THUMB.wBase, wTip: THUMB.wTip })}
            fill={thumbActive ? color("thumb") : restFill("thumb")}
            style={thumbActive ? { filter: `drop-shadow(0 0 7px ${color("thumb")})` } : undefined}
          />
        </g>

        {FINGERS.map((f) => {
          const id = ids[f.slot];
          const active = activeFingers.includes(id);
          return (
            <g
              key={id}
              transform={`rotate(${f.splay} ${f.cx} ${f.baseY}) translate(0 ${active ? -9 : 0})`}
              style={{ transition: "transform 140ms ease-out" }}
            >
              <path
                d={fingerPath(f)}
                fill={active ? color(id) : restFill(id)}
                style={active ? { filter: `drop-shadow(0 0 7px ${color(id)})` } : undefined}
              />
            </g>
          );
        })}

        <path d={PALM} fill="color-mix(in oklab, var(--bl-text-primary) 10%, var(--bl-bg-card))" />
      </g>

      {/* Подписи клавиш над поднятыми пальцами: вне зеркала, чтобы текст читался */}
      {FINGERS.map((f) => {
        const id = ids[f.slot];
        const key = fingerKeys[id];
        if (!activeFingers.includes(id) || !key) return null;
        const cx = side === "left" ? f.cx : WIDTH - f.cx;
        const top = f.baseY - f.length - 9;
        const w = Math.max(34, key.length * 11 + 18);
        return (
          <g key={`label-${id}`}>
            <rect x={cx - w / 2} y={top - 36} width={w} height={28} rx={8} fill="var(--bl-bg-card)" stroke={color(id)} strokeWidth={2.5} />
            <text x={cx} y={top - 16} textAnchor="middle" fontSize={15} fontWeight={700} fill="var(--bl-text-primary)">
              {key}
            </text>
          </g>
        );
      })}

      <text
        x={side === "left" ? 112 : WIDTH - 112}
        y={266}
        textAnchor="middle"
        fontSize={13}
        fontWeight={600}
        fill="var(--bl-text-muted)"
      >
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

/** Две компактные руки: нужный палец поднят, подсвечен цветом своей зоны и подписан. */
export function HandsGuide({ activeFingers, fingerKeys = {}, className }: HandsGuideProps) {
  const description =
    activeFingers.length > 0
      ? activeFingers.map(fingerCaption).join(" + ")
      : "Пальцы лежат на домашнем ряду";

  return (
    <figure className={cn("flex flex-col items-center gap-1.5", className)}>
      <svg
        viewBox={`0 ${-PAD_TOP} ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full max-w-[330px]"
        role="img"
        aria-label={`Каким пальцем нажимать: ${description}`}
      >
        <Hand side="left" activeFingers={activeFingers} fingerKeys={fingerKeys} />
        <Hand side="right" activeFingers={activeFingers} fingerKeys={fingerKeys} />
      </svg>
      <figcaption className="flex min-h-5 flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-text-secondary">
        {activeFingers.length === 0 ? (
          <span>{description}</span>
        ) : (
          activeFingers.map((id) => (
            <span key={id} className="inline-flex items-center gap-1.5 font-medium text-text-primary">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: color(id) }} />
              {fingerCaption(id)}
            </span>
          ))
        )}
      </figcaption>
    </figure>
  );
}
