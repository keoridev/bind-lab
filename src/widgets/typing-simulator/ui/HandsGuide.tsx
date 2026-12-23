import { cn } from "@/shared/lib";
import { FINGER_META, type FingerId } from "../model/typingData";

interface FingerOverlay {
  slot: "pinky" | "ring" | "middle" | "index";
  /** Органичный сужающийся контур пальца в локальных координатах левой кисти (0..230 x 0..176) */
  path: string;
  /** Центр подушечки кончика пальца — буква рисуется прямо на нём, не торчит сверху */
  padX: number;
  padY: number;
  nailPath: string;
}

/**
 * Единый анатомический силуэт левой кисти (вид сверху, как руки лежат на клавиатуре):
 * плавный переход запястья в ладонь, естественная ширина основания большого пальца (тенар)
 * и реалистичные пропорции всех 5 пальцев.
 */
const LEFT_HAND_SILHOUETTE =
  "M 56 174 " +
  "C 52 156 44 138 40 118 " +
  "C 36 102 32 82 30 66 " +
  "C 28.5 56 42.5 53 45.5 63 " +
  "L 54 96 " +
  "C 55.5 98 58.5 97 59 94 " +
  "L 57 42 " +
  "C 56.5 31 73 30 74.5 41 " +
  "L 79 90 " +
  "C 80 93 83.5 93 84 90 " +
  "L 86 30 " +
  "C 86.5 18 104.5 18 105 30 " +
  "L 106 89 " +
  "C 106.5 92 110 92.5 111 89.5 " +
  "L 117 42 " +
  "C 118.5 31 135 33 134 44 " +
  "L 129 98 " +
  "C 129 104 134 108 140 105 " +
  "L 164 89 " +
  "C 174 82.5 186 95 177 104.5 " +
  "L 150 132 " +
  "C 141 141 135 154 131 174 Z";

const LEFT_FINGERS: readonly FingerOverlay[] = [
  {
    slot: "pinky",
    path: "M 39 104 L 30 66 C 28.5 56 42.5 53 45.5 63 L 55 98 C 51 104 44 106 39 104 Z",
    padX: 38,
    padY: 66,
    nailPath: "M 33.5 64 C 33 58.5 41.5 57 42.5 62.5 C 40 65 35.5 65.5 33.5 64 Z",
  },
  {
    slot: "ring",
    path: "M 58 96 L 57 42 C 56.5 31 73 30 74.5 41 L 79 93 C 73 98 63 99 58 96 Z",
    padX: 65.5,
    padY: 44,
    nailPath: "M 60.5 41 C 60.5 35 70.5 34.5 71 40.5 C 68.5 43.5 62.5 43.5 60.5 41 Z",
  },
  {
    slot: "middle",
    path: "M 83 93 L 86 30 C 86.5 18 104.5 18 105 30 L 106 92 C 99 97 89 97 83 93 Z",
    padX: 95.5,
    padY: 33,
    nailPath: "M 89.5 30 C 90 23.5 101 23.5 101.5 30 C 98.5 33 92.5 33 89.5 30 Z",
  },
  {
    slot: "index",
    path: "M 110 95 L 117 42 C 118.5 31 135 33 134 44 L 129 98 C 122 101 114 100 110 95 Z",
    padX: 125,
    padY: 45,
    nailPath: "M 120 42.5 C 121 36.5 131 37.5 130.5 43.5 C 127.5 46 122 45.5 120 42.5 Z",
  },
];

const LEFT_THUMB_PATH =
  "M 135 110 L 164 89 C 174 82.5 186 95 177 104.5 L 150 132 C 141 135 133 124 135 110 Z";

const LEFT_IDS: Record<FingerOverlay["slot"], FingerId> = {
  pinky: "lp",
  ring: "lr",
  middle: "lm",
  index: "li",
};

const RIGHT_IDS: Record<FingerOverlay["slot"], FingerId> = {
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

  // Левая кисть: 60..245, правая зеркально: 395..580 (широкая посадка под всю клавиатуру 640px)
  const transform = isRight ? "translate(580 0) scale(-1 1)" : "translate(60 0)";

  return (
    <g>
      <g transform={transform}>
        {/* Единая форма кисти */}
        <path
          d={LEFT_HAND_SILHOUETTE}
          fill="var(--bl-bg-elevated)"
          stroke="var(--bl-border-strong)"
          strokeWidth={1.4}
          strokeLinejoin="round"
        />

        {/* Мягкие линии костяшек для объёма кисти */}
        <path
          d="M 52 108 Q 92 100 126 108"
          fill="none"
          stroke="var(--bl-border-subtle)"
          strokeWidth={1.2}
          strokeLinecap="round"
        />

        {/* Подсветка только активного пальца внутри контура */}
        {LEFT_FINGERS.map((f) => {
          const id = ids[f.slot];
          const active = activeFingers.includes(id);
          return (
            <g key={id}>
              {active && (
                <path
                  d={f.path}
                  fill={`color-mix(in oklab, ${fingerColor(id)} 42%, var(--bl-bg-card))`}
                  stroke={fingerColor(id)}
                  strokeWidth={1.6}
                  strokeLinejoin="round"
                  className="transition-all duration-150"
                />
              )}
              {!active && (
                <path
                  d={f.nailPath}
                  fill="var(--bl-bg-card)"
                  opacity={0.55}
                />
              )}
            </g>
          );
        })}

        {/* Подсветка большого пальца */}
        {thumbActive && (
          <path
            d={LEFT_THUMB_PATH}
            fill={`color-mix(in oklab, ${fingerColor("thumb")} 42%, var(--bl-bg-card))`}
            stroke={fingerColor("thumb")}
            strokeWidth={1.6}
            strokeLinejoin="round"
            className="transition-all duration-150"
          />
        )}
      </g>

      {/* Встроенная подушечка с буквой прямо на активном кончике пальца (ничего не торчит снаружи) */}
      {LEFT_FINGERS.map((f) => {
        const id = ids[f.slot];
        if (!activeFingers.includes(id)) return null;
        const key = fingerKeys[id];
        const cx = isRight ? 580 - f.padX : 60 + f.padX;
        const cy = f.padY;
        const shortKey =
          key && key.length > 3 ? key.slice(0, 3) : (key ?? "");

        return (
          <g key={`pad-${id}`}>
            <circle
              cx={cx}
              cy={cy}
              r={11.5}
              fill={fingerColor(id)}
              stroke="var(--bl-bg-card)"
              strokeWidth={1.8}
            />
            {shortKey && (
              <text
                x={cx}
                y={cy + 3.8}
                textAnchor="middle"
                fontSize={shortKey.length > 1 ? 8.5 : 11}
                fontWeight={700}
                fontFamily="var(--font-mono)"
                fill="#ffffff"
              >
                {shortKey}
              </text>
            )}
          </g>
        );
      })}

      {/* Спокойная подпись кисти в центре ладони */}
      <text
        x={isRight ? 492 : 148}
        y={144}
        textAnchor="middle"
        fontSize={11}
        fontWeight={500}
        fill="var(--bl-text-muted)"
      >
        {isRight ? "Правая рука" : "Левая рука"}
      </text>
    </g>
  );
}

interface HandsGuideProps {
  activeFingers: FingerId[];
  fingerKeys?: Partial<Record<FingerId, string>>;
  /** Одна рука — чтобы поставить её сбоку от клавиатуры. */
  side?: "left" | "right";
  className?: string;
}

/** Цельная анатомическая векторная схема обеих кистей в масштабе клавиатуры. */
export function HandsGuide({
  activeFingers,
  fingerKeys = {},
  side,
  className,
}: HandsGuideProps) {
  const description =
    activeFingers.length > 0
      ? activeFingers.map((f) => FINGER_META[f].label).join(" + ")
      : "Руки в базовой позиции";

  const thumbActive = activeFingers.includes("thumb");
  const thumbKey = fingerKeys.thumb;

  if (side) {
    return (
      <svg
        viewBox={side === "left" ? "55 10 195 166" : "390 10 195 166"}
        className={className}
        role="img"
        aria-label={`${side === "left" ? "Левая" : "Правая"} рука. Каким пальцем нажимать: ${description}`}
      >
        <SingleHand side={side} activeFingers={activeFingers} fingerKeys={fingerKeys} />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 10 640 166"
      className={cn("kids-hands h-[136px] w-full max-w-[640px] sm:h-[154px]", className)}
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
            x={272}
            y={94}
            width={96}
            height={24}
            rx={7}
            fill="var(--bl-bg-card)"
            stroke={fingerColor("thumb")}
            strokeWidth={1.5}
          />
          <text
            x={320}
            y={110}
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
