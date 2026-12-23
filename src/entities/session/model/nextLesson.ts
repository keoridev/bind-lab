import {
  COURSE_TOPICS,
  LEVELS_BY_TOPIC,
  type TopicKey,
  type TopicLevel,
} from "@/entities/level";

export interface NextLesson {
  topic: TopicKey;
  /** Место уровня в разделе — для openLesson. */
  index: number;
  level: TopicLevel;
}

/**
 * Урок для кнопки «Начать / Продолжить»: ближайший непройденный.
 * Сначала смотрим раздел, где занимались, начиная с открытого уровня, потом остальные.
 * null — весь курс пройден.
 */
export function getNextLesson(
  activeTopic: TopicKey,
  topicIndices: Record<TopicKey, number>,
  completedLevelIds: readonly string[]
): NextLesson | null {
  const done = new Set(completedLevelIds);
  const topics = COURSE_TOPICS.includes(activeTopic)
    ? [activeTopic, ...COURSE_TOPICS.filter((t) => t !== activeTopic)]
    : COURSE_TOPICS;
  for (const topic of topics) {
    const levels = LEVELS_BY_TOPIC[topic];
    const from = topicIndices[topic] ?? 0;
    for (let i = 0; i < levels.length; i++) {
      const index = (from + i) % levels.length;
      if (!done.has(levels[index].id)) return { topic, index, level: levels[index] };
    }
  }
  return null;
}
