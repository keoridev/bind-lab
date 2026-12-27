import type { ReactNode } from "react";
import { cn, TIERS, TREE_CENTER } from "@/shared/lib";

interface TreeDrawingProps {
  label: string;
  /** Ёлка наряжена целиком: звезда на макушке горит. */
  full: boolean;
  className?: string;
  children: ReactNode;
}

/** Сама ёлка: ствол, ветки и звезда. Игрушки приходят внутрь, места для них даёт treeSlots. */
export function TreeDrawing({ label, full, className, children }: TreeDrawingProps) {
  return (
    <svg viewBox="0 0 400 470" role="img" aria-label={label} className={cn("h-auto w-full", className)}>
      <rect x="182" y="414" width="36" height="44" fill="var(--tree-trunk)" />
      {[...TIERS].reverse().map((t, i) => (
        <path
          key={t.top}
          d={`M${TREE_CENTER - t.from} ${t.top} L${TREE_CENTER + t.from} ${t.top} L${TREE_CENTER + t.to} ${t.bottom} Q${TREE_CENTER} ${t.bottom + 22} ${TREE_CENTER - t.to} ${t.bottom}Z`}
          fill={i % 2 === 0 ? "var(--tree)" : "var(--tree-shade)"}
        />
      ))}
      <path
        d="M200 8 L207 27 L227 28 L211 40 L217 60 L200 48 L183 60 L189 40 L173 28 L193 27Z"
        fill={full ? "var(--toy-gold)" : "none"}
        stroke={full ? "var(--toy-line)" : "var(--bl-border-strong)"}
        strokeWidth="1.6"
        strokeDasharray={full ? undefined : "4 3"}
        strokeLinejoin="round"
      />
      {children}
    </svg>
  );
}
