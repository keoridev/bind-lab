import type { CSSProperties } from "react";
import { cn } from "@/shared/lib";

interface LevelGarlandProps {
  /** Уровни раздела по порядку: пройден или нет. */
  done: boolean[];
  /** Номер открытого уровня, с нуля. */
  current: number;
}

const COLORS = 4;

/**
 * Гирлянда под шапкой: одна лампочка — один уровень. Горят все:
 * впереди — мигают волной, пройденные светят ярко и ровно.
 */
export function LevelGarland({ done, current }: LevelGarlandProps) {
  const lit = done.filter(Boolean).length;
  const label = `Пройдено уровней: ${lit} из ${done.length}`;
  return (
    <div
      role="img"
      aria-label={label}
      title={label}
      className="flex h-10 w-full shrink-0 overflow-hidden"
    >
      {done.map((isLit, i) => (
        <div
          key={i}
          className={cn("relative h-full min-w-0 flex-1", isLit && "garland-lit")}
          style={
            {
              "--bulb": `var(--garland-${(i % COLORS) + 1})`,
              "--twinkle-delay": `-${((i * 7) % 12) * 0.2}s`,
            } as CSSProperties
          }
        >
          <span className="garland-glow" />
          <svg
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <path
              d="M0 0 Q50 18 100 0"
              fill="none"
              stroke="var(--garland-wire)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <svg
            viewBox="0 0 12 20"
            className="absolute left-1/2 top-[7px] h-[27px] w-4 max-w-full -translate-x-1/2"
          >
            <rect x="4" y="0" width="4" height="4" fill="var(--garland-wire)" />
            <path
              className="garland-bulb"
              d="M6 3.5 C10 6 11 9.5 10 12.5 C9.2 15 7.4 16.5 6 17.5 C4.6 16.5 2.8 15 2 12.5 C1 9.5 2 6 6 3.5Z"
              stroke={i === current ? "var(--bl-text-primary)" : "none"}
              strokeWidth="1.4"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}
