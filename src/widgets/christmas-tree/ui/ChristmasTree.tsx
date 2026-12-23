import { useMemo } from "react";
import { COURSE_TOPICS, LEVELS_BY_TOPIC } from "@/entities/level";
import { cn } from "@/shared/lib";
import { TIERS, TREE_CENTER, treeSlots } from "../lib/treeSlots";
import { Toy } from "./Toy";

interface ChristmasTreeProps {
  completedLevelIds: readonly string[];
  className?: string;
}

/** Ёлка курса: один пройденный уровень — одна игрушка, весь курс — звезда на макушке. */
export function ChristmasTree({ completedLevelIds, className }: ChristmasTreeProps) {
  const levels = COURSE_TOPICS.flatMap((t) => LEVELS_BY_TOPIC[t]);
  const total = levels.length;
  const slots = useMemo(() => treeSlots(total), [total]);
  // Вешаем в том порядке, в котором проходили уроки
  const hung = [...new Set(completedLevelIds)].flatMap(
    (id) => levels.find((l) => l.id === id) ?? []
  );
  const full = total > 0 && hung.length === total;

  return (
    <svg
      viewBox="0 0 400 470"
      role="img"
      aria-label={`Ёлка: игрушек ${hung.length} из ${total}`}
      className={cn("h-auto w-full", className)}
    >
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
      {hung.map((level, i) => (
        <g key={level.id} transform={`translate(${slots[i].x} ${slots[i].y}) scale(1.15)`}>
          <g className={i === hung.length - 1 ? "toy-new" : undefined}>
            <title>{level.title}</title>
            <Toy topic={level.topic} variant={i} />
          </g>
        </g>
      ))}
    </svg>
  );
}
