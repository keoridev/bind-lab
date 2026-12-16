import type { TopicKey } from "@/entities/level";
import type { TrackId } from "@/entities/session";

export interface Scenario {
  id: TrackId;
  title: string;
  /** Кому подойдёт: одна короткая строка */
  audience: string;
  topics: TopicKey[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: "from-scratch",
    title: "С нуля за ПК",
    audience: "Дети и те, кто впервые за компьютером",
    // Простые комбинации — начало Блокнота (уровни «Новичок»)
    topics: ["mouse", "touchpad", "typing", "notepad"],
  },
  {
    id: "speed-up",
    title: "Ускориться в работе и коде",
    audience: "Студенты и начинающие разработчики: уже кликаю и печатаю",
    topics: ["notepad", "browser", "windows"],
  },
  {
    id: "check",
    title: "Проверить себя",
    audience: "Хочу быстро оценить скорость или сдать экзамен",
    topics: ["typing"],
  },
];

export const TRACK_TITLES: Record<TrackId, string> = Object.fromEntries(
  SCENARIOS.map((s) => [s.id, s.title])
) as Record<TrackId, string>;
