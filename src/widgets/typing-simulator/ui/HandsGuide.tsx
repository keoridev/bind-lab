import { cn } from "@/shared/lib";
import { FINGER_META, type FingerId } from "../model/typingData";

interface FingerSpec {
  slot: "pinky" | "ring" | "middle" | "index";
  /** Координаты в локальной системе левой кисти (0..240 x 0..162) */
  path: string;
  tipX: number;
  tipY: number;
}

/**
 * Пропорциональные анатомические пальцы левой кисти (правая — зеркальная копия).
 * Мизинец короче и тоньше, средний самый длинный, плавные сужающиеся контуры.
 */
const LEFT_FINGERS: readonly FingerSpec[] = [
  {
    slot: "pinky",
    path: "M42 104 L34 62 C32.5 54 44.5 51.5 47 59.5 L57 98 Z",
    tipX: 39,
    tipY: 54,
  },
  {
    slot: "ring",
    path: "M64 96 L60 40 C59.5 31.5 73 30.5 74.5 39 L80 94 Z",
    tipX: 67,
    tipY: 33,
  },
  {
    slot: "middle",
    path: "M89 93 L89 31 C89 22 104 22 104 31 L105 93 Z",
    tipX: 96.5,
    tipY: 24,
  },
  {
    slot: "index",
    path: "M114 95 L119 42 C120 33.5 134 35 133.5 43.5 L129 98 Z",
    tipX: 126.5,
    tipY: 36,
  },
];

// Плавная ладонь без резких углов и громоздких обводок
const LEFT_PALM_PATH =
  "M44 100 C43 92 52 88 64 89 L126 90 C136 91 142 98 142 108 L142 128 C141 143 128 152 108 152 L74 152 C54 152 43 142 42 126 Z";

// Естественный большой палец сбоку ладони, направленный к Пробелу
const LEFT_THUMB_PATH =
  "M137 116 L166 98 C174 93 182 103 175 110 L146 135 C140 139 134 134 135 126 Z";

const LEFT_IDS: Record<FingerSpec["slot"], FingerId> = {
  pinky: "lp",
  ring: "lr",
  middle: "lm",
  index: "li",
};

const RIGHT_IDS: Record<FingerSpec["slot"], FingerId> = {
  pinky: "rp",
  ring: "rr",
  middle: "rm",
  index: "ri",
};

function fingerColor(id: FingerId) {
  return `var(${FINGER_META[id].colorVar})`;
}

interface SingleHandProps {
  side: "left" | "right";
  activeFingers: FingerId[];
  fingerKeys: Partial<Record<FingerId, string>>;
}

function SingleHand({ side, activeFingers, fingerKeys }: SingleHandProps) {
  const ids = side === "left" ? LEFT_IDS : RIGHT_IDS;
  const isRight = side === "right";
  const thumbActive = activeFingers.includes("thumb");

  // Левая рука сдвинута на 40..220, правая зеркально 340..520 (центр пробела ~280)
  const groupTransform = isRight
    ? "translate(520 0) scale(-1 1)"
    : "translate(40 0)";

  return (
    <g>
      <g transform={groupTransform}>
        {/* Пальцы */}
        {LEFT_FINGERS.map((f) => {
          const id = ids[f.slot];
          const active = activeFingers.includes(id);
          return (
            <path
              key={id}
              d={f.path}
              transform={active ? "translate(0 -5)" : undefined}
              fill={
                active
                  ? `color-mix(in oklab, ${fingerColor(id)} 82%, var(--bl-bg-card))`
                  : "var(--bl-bg-elevated)"
              }
              stroke={active ? fingerColor(id) : "var(--bl-border-strong)"}
              strokeWidth={active ? 1.8 : 1.3}
              strokeLinejoin="round"
              className="transition-all duration-150"
            />
          );
        })}

        {/* Большой палец */}
        <path
          d={LEFT_THUMB_PATH}
          transform={thumbActive ? "translate(3 -3)" : undefined}
          fill={
            thumbActive
              ? `color-mix(in oklab, ${fingerColor("thumb")} 78%, var(--bl-bg-card))`
              : "var(--bl-bg-elevated)"
          }
          stroke={thumbActive ? fingerColor("thumb") : "var(--bl-border-strong)"}
          strokeWidth={thumbActive ? 1.8 : 1.3}
          strokeLinejoin="round"
          className="transition-all duration-150"
        />

        {/* Ладонь */}
        <path
          d={LEFT_PALM_PATH}
          fill="var(--bl-bg-card)"
          stroke="var(--bl-border-strong)"
          strokeWidth={1.3}
          strokeLinejoin="round"
        />

        {/* Лёгкий акцентный штрих-сустав на активном пальце */}
        {LEFT_FINGERS.map((f) => {
          const id = ids[f.slot];
          if (!activeFingers.includes(id)) return null;
          return (
            <circle
              key={`dot-${id}`}
              cx={f.tipX}
              cy={f.tipY + 3}
              r={3}
              fill="var(--bl-bg-card)"
              opacity={0.9}
            />
          );
        })}
      </g>

      {/* Подпись клавиши над активным пальцем (вне зеркала) */}
      {LEFT_FINGERS.map((f) => {
        const id = ids[f.slot];
        const key = fingerKeys[id];
        if (!activeFingers.includes(id) || !key) return null;
        const x = isRight ? 520 - f.tipX : 40 + f.tipX;
        const y = Math.max(16, f.tipY - 14);
        const w = Math.max(26, key.length * 8 + 12);
        return (
          <g key={`lbl-${id}`}>
            <rect
              x={x - w / 2}
              y={y - 11}
              width={w}
              height={20}
              rx={6}
              fill="var(--bl-bg-card)"
              stroke={fingerColor(id)}
              strokeWidth={1.6}
            />
            <text
              x={x}
              y={y + 3}
              textAnchor="middle"
              fontSize={11}
              fontWeight={700}
              fontFamily="var(--font-mono)"
              fill="var(--bl-text-primary)"
            >
              {key}
            </text>
          </g>
        );
      })}

      {/* Подпись руки внутри ладони */}
      <text
        x={isRight ? 428 : 132}
        y={128}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={600}
        fill="var(--bl-text-muted)"
      >
        {isRight ? "Правая" : "Левая"}
      </text>
    </g>
  );
}

interface HandsGuideProps {
  activeFingers: FingerId[];
  fingerKeys?: Partial<Record<FingerId, string>>;
  className?: string;
}

/** Компактная пропорциональная SVG-схема обеих кистей, полностью помещающаяся в рабочую область. */
export function HandsGuide({
  activeFingers,
  fingerKeys = {},
  className,
}: HandsGuideProps) {
  const description =
    activeFingers.length > 0
      ? activeFingers.map((f) => FINGER_META[f].label).join(" + ")
      : "Руки в базовой позиции";

  const thumbActive = activeFingers.includes("thumb");
  const thumbKey = fingerKeys.thumb;

  return (
    <svg
      viewBox="0 0 560 158"
      className={cn("h-[118px] w-auto max-w-full sm:h-[132px]", className)}
      role="img"
      aria-label={`Каким пальцем нажимать: ${description}`}
    >
      <SingleHand
        side="left"
        activeFingers={activeFingers}
        fingerKeys={fingerKeys}
      />
      <SingleHand
        side="right"
        activeFingers={activeFingers}
        fingerKeys={fingerKeys}
      />

      {/* Подпись Пробела по центру между большими пальцами */}
      {thumbActive && thumbKey && (
        <g>
          <rect
            x={236}
            y={94}
            width={88}
            height={22}
            rx={6}
            fill="var(--bl-bg-card)"
            stroke={fingerColor("thumb")}
            strokeWidth={1.6}
          />
          <text
            x={280}
            y={109}
            textAnchor="middle"
            fontSize={11}
            fontWeight={700}
            fontFamily="var(--font-mono)"
            fill="var(--bl-text-primary)"
          >
            {thumbKey}
          </text>
        </g>
      )}
    </svg>
  );
}
