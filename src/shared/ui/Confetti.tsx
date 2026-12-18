import { useMemo } from "react";

const COLORS = ["#22c55e", "#3b82f6", "#6366f1", "#06b6d4", "#f59e0b", "#ec4899"];

/** Лёгкое конфетти на чистом CSS. Монтируется на момент успеха и размонтируется родителем. */
export function Confetti({ count = 36 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: `${(i * 97) % 100}%`,
        delay: `${((i * 37) % 50) / 100}s`,
        color: COLORS[i % COLORS.length],
        duration: `${1.4 + ((i * 13) % 10) / 10}s`,
      })),
    [count]
  );
  return (
    <div className="kids-confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: p.left,
            background: p.color,
            animationDelay: p.delay,
            animationDuration: p.duration,
          }}
        />
      ))}
    </div>
  );
}
