import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOPIC_ORDER,
  TOTAL_ALL_LEVELS,
  type TopicKey,
} from "@/entities/level";
import type { MistakeEntry, TypingStats } from "./store";

export interface ModuleStats {
  topic: TopicKey;
  title: string;
  done: number;
  total: number;
  /** Доля уровней без ошибок, 0–100 */
  accuracy: number;
  mistakes: MistakeEntry[];
}

export interface ReportInput {
  completedLevelIds: string[];
  mistakesMap: Record<string, MistakeEntry>;
  typingStats: TypingStats;
}

export interface ResultReport {
  done: number;
  total: number;
  /** Точность печати, % */
  accuracy: number;
  /** Скорость печати, зн/мин */
  cpm: number;
  modules: ModuleStats[];
  /** Две самые частые ошибки по всему курсу */
  topMistakes: MistakeEntry[];
}

function sortMistakes(list: MistakeEntry[]): MistakeEntry[] {
  return [...list].sort((a, b) => b.count - a.count);
}

export function buildModuleStats(
  topic: TopicKey,
  completedLevelIds: string[],
  mistakesMap: Record<string, MistakeEntry>
): ModuleStats {
  const levels = LEVELS_BY_TOPIC[topic];
  const done = levels.filter((l) => completedLevelIds.includes(l.id)).length;
  const mistakes = sortMistakes(
    levels.flatMap((l) => (mistakesMap[l.id] ? [mistakesMap[l.id]] : []))
  );
  const withMistake = mistakes.length;
  const accuracy =
    done + withMistake > 0
      ? Math.round((done / (done + withMistake)) * 100)
      : 100;
  return {
    topic,
    title: TOPIC_META[topic].title,
    done,
    total: levels.length,
    accuracy,
    mistakes,
  };
}

export function buildResultReport(input: ReportInput): ResultReport {
  const { completedLevelIds, mistakesMap, typingStats } = input;
  const modules = TOPIC_ORDER.map((t) =>
    buildModuleStats(t, completedLevelIds, mistakesMap)
  );
  const { totalChars, totalErrors, totalTimeMs } = typingStats;
  return {
    done: modules.reduce((sum, m) => sum + m.done, 0),
    total: TOTAL_ALL_LEVELS,
    accuracy:
      totalChars + totalErrors > 0
        ? Math.round((totalChars / (totalChars + totalErrors)) * 100)
        : 100,
    cpm:
      totalTimeMs > 0 ? Math.round((totalChars / (totalTimeMs / 1000)) * 60) : 0,
    modules,
    topMistakes: sortMistakes(Object.values(mistakesMap)).slice(0, 2),
  };
}
