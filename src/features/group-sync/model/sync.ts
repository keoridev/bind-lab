import { type TopicKey } from "@/entities/level";
import { buildModuleStats, useSessionStore } from "@/entities/session";
import { isGroupSyncConfigured, upsertGroupResult } from "../api/groupApi";

/**
 * Отправляет прогресс по модулю в таблицу группы.
 * Ничего не делает без кода группы, имени ученика или настроенного Supabase;
 * ошибки сети не мешают занятию.
 */
export function syncModuleResult(topic: TopicKey): void {
  const { groupCode, studentName, completedLevelIds, mistakesMap } =
    useSessionStore.getState();
  if (!groupCode || !studentName || !isGroupSyncConfigured()) return;

  const stats = buildModuleStats(topic, completedLevelIds, mistakesMap);
  upsertGroupResult({
    group_code: groupCode,
    student_name: studentName,
    module: topic,
    score: stats.done,
    accuracy: stats.accuracy,
    mistakes_json: stats.mistakes.slice(0, 5),
  }).catch((err) => console.warn("[group-sync]", err));
}
