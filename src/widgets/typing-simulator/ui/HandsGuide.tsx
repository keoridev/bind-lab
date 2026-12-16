import { cn } from "@/shared/lib";
import { FINGER_META, type FingerId } from "../model/typingData";

interface FingerSpec {
  slot: "pinky" | "ring" | "middle" | "index";
  /** Пропорциональные координаты в локальной системе левой кисти */
  path: string;
  tipX: number;
  tipY: number;
}

/**
 * Естественные пропорции пальцев (длина среднего ≈ 0.85 высоты ладони, без вытянутых «сосисок»).
 * Сверху оставлен безопасный запас (0..34) под компактный бейдж, чтобы ничего не вылезало за край.
 */
const LEFT_FINGERS: readonly FingerSpec[] = [
  {
    slot: "pinky",
    path: "M46 96 L40 68 C39 61.5 50 59.5 52 66 L59 93 Z",
    tipX: 45,
    tipY: 62,
  },
  {
    slot: "ring",
    path: "M64 92 L62 52 C61.5 45 73.5 44.5 74.5 51.5 L78 90 Z",
    tipX: 68,
    tipY: 47,
  },
  {
    slot: "middle",
    path: "M84 90 L84 44 C84 36.5 97 36.5 97 44 L98 90 Z",
    tipX: 90.5,
    tipY: 39,
  },
  {
    slot: "index",
    path: "M104 91 L107 53 C108 46 120 47 119.5 54 L117 93 Z",
    tipX: 113.5,
    tipY: 48,
  },
];

// Компактная округлая ладонь
const LEFT_PALM_PATH =
  "M46 94 C45 87 54 84 65 85 L114 86 C123 87 129 93 129 102 L129 122 C128 136 116 144 98 144 L73 144 C55 144 45 135 45 120 Z";

// Естественный большой палец сбоку ладони
const LEFT_THUMB_PATH =
  "M125 110 L149 95 C156 91 163 100 157 106 L133 128 C128 132 123 127 124 120 Z";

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

  const groupTransform = isRight
    ? "translate(490 0) scale(-1 1)"
    : "translate(50 0)";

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
              transform={active ? "translate(0 -3)" : undefined}
              fill={
                active
                  ? `color-mix(in oklab, ${fingerColor(id)} 62%, var(--bl-bg-card))`
                  : "var(--bl-bg-elevated)"
              }
              stroke={active ? fingerColor(id) : "var(--bl-border-strong)"}
              strokeWidth={active ? 1.6 : 1.2}
              strokeLinejoin="round"
              className="transition-all duration-150"
            />
          );
        })}

        {/* Большой палец */}
        <path
          d={LEFT_THUMB_PATH}
          transform={thumbActive ? "translate(2 -2)" : undefined}
          fill={
            thumbActive
              ? `color-mix(in oklab, ${fingerColor("thumb")} 62%, var(--bl-bg-card))`
              : "var(--bl-bg-elevated)"
          }
          stroke={thumbActive ? fingerColor("thumb") : "var(--bl-border-strong)"}
          strokeWidth={thumbActive ? 1.6 : 1.2}
          strokeLinejoin="round"
          className="transition-all duration-150"
        />

        {/* Ладонь */}
        <path
          d={LEFT_PALM_PATH}
          fill="var(--bl-bg-card)"
          stroke="var(--bl-border-strong)"
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      </g>

      {/* Аккуратная подпись клавиши строго внутри viewBox */}
      {LEFT_FINGERS.map((f) => {
        const id = ids[f.slot];
        const key = fingerKeys[id];
        if (!activeFingers.includes(id) || !key) return null;
        const rawX = isRight ? 490 - f.tipX : 50 + f.tipX;
        const w = Math.max(24, Math.min(72, key.length * 7.5 + 12));
        const x = Math.max(w / 2 + 4, Math.min(540 - w / 2 - 4, rawX));
        const y = Math.max(14, f.tipY - 14);
        return (
          <g key={`lbl-${id}`}>
            <rect
              x={x - w / 2}
              y={y - 10}
              width={w}
              height={19}
              rx={5}
              fill="var(--bl-bg-card)"
              stroke={fingerColor(id)}
              strokeWidth={1.4}
            />
            <text
              x={x}
              y={y + 3}
              textAnchor="middle"
              fontSize={10.5}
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
        x={isRight ? 403 : 137}
        y={121}
        textAnchor="middle"
        fontSize={10}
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

/** Компактная и естественная SVG-схема обеих кистей, без обрезания и вылезающих бейджей. */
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
      viewBox="0 0 540 152"
      className={cn("h-[110px] w-auto max-w-full sm:h-[122px]", className)}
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

      {thumbActive && thumbKey && (
        <g>
          <rect
            x={230}
            y={96}
            width={80}
            height={20}
            rx={5}
            fill="var(--bl-bg-card)"
            stroke={fingerColor("thumb")}
            strokeWidth={1.4}
          />
          <text
            x={270}
            y={109.5}
            textAnchor="middle"
            fontSize={10.5}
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
