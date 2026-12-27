import { useMemo } from "react";
import { COURSE_TOPICS, LEVELS_BY_TOPIC } from "@/entities/level";
import { treeSlots } from "@/shared/lib";
import { TreeDrawing } from "@/shared/ui";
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
    <TreeDrawing label={`Ёлка: игрушек ${hung.length} из ${total}`} full={full} className={className}>
      {hung.map((level, i) => (
        <g key={level.id} transform={`translate(${slots[i].x} ${slots[i].y}) scale(1.15)`}>
          <g className={i === hung.length - 1 ? "toy-new" : undefined}>
            <title>{level.title}</title>
            <Toy topic={level.topic} variant={i} />
          </g>
        </g>
      ))}
    </TreeDrawing>
  );
}
