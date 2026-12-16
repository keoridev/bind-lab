import type { TopicKey } from "@/entities/level";

export interface Scenario {
  id: "from-scratch" | "speed-up" | "check";
  title: string;
  subtitle: string;
  topics: TopicKey[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: "from-scratch",
    title: "С нуля за ПК",
    subtitle: "Мышь, затем тачпад и база печати",
    topics: ["mouse", "touchpad", "typing"],
  },
  {
    id: "speed-up",
    title: "Ускориться в работе и коде",
    subtitle: "Блокнот, браузер и Windows на горячих клавишах",
    topics: ["notepad", "browser", "windows"],
  },
  {
    id: "check",
    title: "Проверить себя",
    subtitle: "Тест скорости печати или экзамен без подсказок",
    topics: ["typing"],
  },
];
