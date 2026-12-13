import { cn } from "@/shared/lib";
import { FINGER_META, type FingerId } from "../model/typingData";

const FINGER_COLOR_VAR: Record<FingerId, string> = {
  lp: "--bl-finger-pinky",
  lr: "--bl-finger-ring",
  lm: "--bl-finger-middle",
  li: "--bl-finger-index-left",
  thumb: "--bl-finger-thumb",
  ri: "--bl-finger-index-right",
  rm: "--bl-finger-middle",
  rr: "--bl-finger-ring",
  rp: "--bl-finger-pinky",
};

interface FingerShape {
  id: FingerId;
  x: number;
  /** Верх пальца: чем меньше, тем длиннее палец */
  top: number;
  width: number;
}

// Пальцы над ладонью, слева направо. Ладони: левая x 20–170, правая x 250–400, верх ладони y=78.
const LEFT_FINGERS: FingerShape[] = [
  { id: "lp", x: 22, top: 40, width: 26 },
  { id: "lr", x: 56, top: 20, width: 28 },
  { id: "lm", x: 92, top: 12, width: 28 },
  { id: "li", x: 128, top: 22, width: 28 },
];
const RIGHT_FINGERS: FingerShape[] = [
  { id: "ri", x: 264, top: 22, width: 28 },
  { id: "rm", x: 300, top: 12, width: 28 },
  { id: "rr", x: 336, top: 20, width: 28 },
  { id: "rp", x: 372, top: 40, width: 26 },
];
const PALM_TOP = 78;

interface HandsGuideProps {
  activeFingers: FingerId[];
  className?: string;
}

function fingerFill(id: FingerId, active: boolean) {
  const color = `var(${FINGER_COLOR_VAR[id]})`;
  return active ? color : `color-mix(in oklab, ${color} 14%, var(--bl-bg-card))`;
}

function Finger({ shape, active }: { shape: FingerShape; active: boolean }) {
  const height = PALM_TOP - shape.top + 14;
  return (
    <g
      className={cn(
        "transition-transform duration-200",
        active && "translate-y-[5px]"
      )}
    >
      <rect
        x={shape.x}
        y={shape.top}
        width={shape.width}
        height={height}
        rx={shape.width / 2}
        fill={fingerFill(shape.id, active)}
        stroke={active ? `var(${FINGER_COLOR_VAR[shape.id]})` : "var(--bl-border-strong)"}
        strokeWidth={active ? 3 : 1.5}
      />
      {/* Ноготь-метка цвета зоны: помогает связать палец с цветом клавиш */}
      <rect
        x={shape.x + shape.width / 2 - 6}
        y={shape.top + 6}
        width={12}
        height={9}
        rx={4}
        fill={`var(${FINGER_COLOR_VAR[shape.id]})`}
        opacity={active ? 0 : 0.85}
      />
    </g>
  );
}

function Thumb({ side, active }: { side: "left" | "right"; active: boolean }) {
  const x = side === "left" ? 150 : 222;
  const rotate = side === "left" ? -35 : 35;
  return (
    <g className={cn("transition-transform duration-200", active && "translate-y-[5px]")}>
      <rect
        x={x}
        y={92}
        width={48}
        height={24}
        rx={12}
        transform={`rotate(${rotate} ${x + 24} 104)`}
        fill={fingerFill("thumb", active)}
        stroke={active ? "var(--bl-finger-thumb)" : "var(--bl-border-strong)"}
        strokeWidth={active ? 3 : 1.5}
      />
    </g>
  );
}

/** Две руки над клавиатурой; нужные пальцы подсвечены цветом своей зоны. */
export function HandsGuide({ activeFingers, className }: HandsGuideProps) {
  const isActive = (id: FingerId) => activeFingers.includes(id);
  const description =
    activeFingers.length > 0
      ? activeFingers.map((f) => FINGER_META[f].label).join(" + ")
      : "Пальцы на домашнем ряду";

  return (
    <figure className={cn("flex w-full flex-col items-center gap-1", className)}>
      <svg
        viewBox="0 0 420 150"
        className="h-auto w-full max-w-[480px]"
        role="img"
        aria-label={`Каким пальцем нажимать: ${description}`}
      >
        {/* Ладони */}
        <rect x={20} y={PALM_TOP} width={150} height={62} rx={26} fill="var(--bl-bg-card)" stroke="var(--bl-border-strong)" strokeWidth={1.5} />
        <rect x={250} y={PALM_TOP} width={150} height={62} rx={26} fill="var(--bl-bg-card)" stroke="var(--bl-border-strong)" strokeWidth={1.5} />

        {LEFT_FINGERS.map((f) => (
          <Finger key={f.id} shape={f} active={isActive(f.id)} />
        ))}
        {RIGHT_FINGERS.map((f) => (
          <Finger key={f.id} shape={f} active={isActive(f.id)} />
        ))}
        <Thumb side="left" active={isActive("thumb")} />
        <Thumb side="right" active={isActive("thumb")} />

        <text x={95} y={128} textAnchor="middle" fontSize={12} fill="var(--bl-text-muted)">
          Левая рука
        </text>
        <text x={325} y={128} textAnchor="middle" fontSize={12} fill="var(--bl-text-muted)">
          Правая рука
        </text>
      </svg>
      <figcaption className="text-xs font-medium text-text-secondary" aria-hidden="true">
        {description}
      </figcaption>
    </figure>
  );
}
