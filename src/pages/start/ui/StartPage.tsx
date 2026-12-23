import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  COURSE_TOPICS,
  LEVELS_BY_TOPIC,
  TOPIC_META,
  type TopicKey,
} from "@/entities/level";
import { getNextLesson, useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { TrainerHeader } from "@/widgets/trainer-header";

const TOPIC_HINTS: Partial<Record<TopicKey, string>> = {
  typing: "Где какая клавиша и как печатать не глядя",
  notepad: "Копировать, вставлять и исправлять текст",
  mouse: "Кликать, выделять и перетаскивать",
  touchpad: "Листать и открывать пальцами на ноутбуке",
};

const ROW =
  "group flex w-full cursor-pointer items-center gap-4 border-b border-border-subtle px-2 py-3.5 text-left transition-colors hover:bg-surface-hover";

/** Стартовый экран: одна большая кнопка и список разделов простыми словами. */
export function StartPage() {
  const navigate = useNavigate();
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const openLesson = useSessionStore((s) => s.openLesson);
  const switchTopic = useSessionStore((s) => s.switchTopic);

  const next = useMemo(
    () => getNextLesson(activeTopic, topicIndices, completedLevelIds),
    [activeTopic, topicIndices, completedLevelIds]
  );
  const isNew = completedLevelIds.length === 0;
  const done = useMemo(() => new Set(completedLevelIds), [completedLevelIds]);

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />
      <main className="mx-auto w-full max-w-[720px] flex-1 px-4 py-8 sm:py-12">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          {isNew ? "Привет! Научимся печатать" : next ? "С возвращением!" : "Все уроки пройдены!"}
        </h1>
        <p className="mt-2 text-lg text-text-secondary">
          {isNew
            ? "Уроки короткие, на пару минут каждый."
            : next
              ? "Продолжим с того же места."
              : "Можно повторить любой раздел или поиграть."}
        </p>

        <button
          type="button"
          autoFocus
          onClick={() =>
            next ? openLesson(next.topic, next.index) : navigate(ROUTES.GAMES)
          }
          className="mt-6 flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl bg-accent px-6 py-5 text-left text-white transition-colors hover:bg-accent-hover"
        >
          <span className="min-w-0">
            <span className="block text-2xl font-extrabold">
              {isNew ? "Начать" : next ? "Продолжить" : "Играть"}
            </span>
            <span className="mt-0.5 block text-base">
              {next
                ? `${TOPIC_META[next.topic].title}: ${next.level.title}`
                : "Цепочка слов и гонка печати"}
            </span>
          </span>
          <ArrowRight className="h-7 w-7 shrink-0" aria-hidden="true" />
        </button>

        <h2 className="mt-10 text-lg font-bold">Или выбери раздел</h2>
        <ul className="mt-2 border-t border-border-subtle">
          {COURSE_TOPICS.map((topic) => {
            const levels = LEVELS_BY_TOPIC[topic];
            const count = levels.filter((l) => done.has(l.id)).length;
            return (
              <li key={topic}>
                <button type="button" onClick={() => switchTopic(topic)} className={ROW}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-bold">{TOPIC_META[topic].title}</span>
                    <span className="block text-base text-text-secondary">{TOPIC_HINTS[topic]}</span>
                  </span>
                  <span className="shrink-0 text-base tabular-nums text-text-secondary">
                    {count} из {levels.length}
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => navigate(ROUTES.GAMES)} className={ROW}>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold">Игры</span>
                <span className="block text-base text-text-secondary">
                  Цепочка слов и гонка: с другом или с ботом
                </span>
              </span>
            </button>
          </li>
        </ul>
      </main>
    </div>
  );
}
