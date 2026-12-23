import { type ReactNode, useEffect, useRef } from "react";
import { Award, Check, HelpCircle, Keyboard, X, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  type TopicLevel,
} from "@/entities/level";
import { formatRecordTime, useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib";

interface LevelSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  /** Панель скрыта на большом экране: остаётся узкая полоска с кнопкой. */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onSelectLevel?: () => void;
  footer?: ReactNode;
}

/** Рекорд уровня справа от названия. */
function RecordTime({ ms }: { ms?: number }) {
  if (ms === undefined) return null;
  return (
    <span className="shrink-0 pt-0.5 text-xs font-medium whitespace-nowrap text-text-muted tabular-nums">
      {formatRecordTime(ms)}
    </span>
  );
}

export function LevelSidebar({
  mobileOpen = false,
  onCloseMobile,
  collapsed = false,
  onToggleCollapsed,
  onSelectLevel,
  footer,
}: LevelSidebarProps) {
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const typingMode = useSessionStore((s) => s.typingMode);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const levelRecords = useSessionStore((s) => s.levelRecords);
  const goToLevel = useSessionStore((s) => s.goToLevel);
  const setTypingMode = useSessionStore((s) => s.setTypingMode);

  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const allTopicLevels = LEVELS_BY_TOPIC[activeTopic] ?? LEVELS_BY_TOPIC.typing;
  const rawIdx = topicIndices[activeTopic] ?? 0;

  const isTypingInspector =
    activeTopic === "typing" && typingMode === "inspector";

  const visibleEntries: { level: TopicLevel; globalIndex: number }[] =
    activeTopic === "typing" && !isTypingInspector
      ? allTopicLevels
          .map((level, globalIndex) => ({ level, globalIndex }))
          .filter((entry) => entry.level.typingTrack === typingMode)
      : allTopicLevels.map((level, globalIndex) => ({ level, globalIndex }));

  // Вычисляем активный индекс строго внутри видимого курса
  const currentIdx = (() => {
    if (activeTopic !== "typing" || isTypingInspector) return rawIdx;
    if (visibleEntries.some((e) => e.globalIndex === rawIdx)) return rawIdx;
    return visibleEntries[0]?.globalIndex ?? 0;
  })();

  const doneCount = visibleEntries.filter((e) =>
    completedLevelIds.includes(e.level.id)
  ).length;

  const bestTimes = visibleEntries.flatMap((e) => levelRecords[e.level.id] ?? []);
  const bestTotal = bestTimes.reduce((sum, ms) => sum + ms, 0);

  const sidebarTitle =
    activeTopic === "typing"
      ? typingMode === "keys"
        ? "Изучение клавиш"
        : typingMode === "touch"
          ? "Слепая печать"
          : "Что за клавиша?"
      : TOPIC_META[activeTopic].title;

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({
      block: "nearest",
      behavior: "smooth",
    });
  }, [activeTopic, typingMode, currentIdx]);

  const handleSelect = (globalIdx: number) => {
    goToLevel(globalIdx);
    onSelectLevel?.();
    onCloseMobile?.();
  };

  // Группировка по этапам — внутри каждого этапа уроки и экзамен разделены визуально
  const hasStages = visibleEntries.some((e) => Boolean(e.level.stageLabel));
  const groupedStages: {
    stage: string | null;
    lessons: { level: TopicLevel; globalIndex: number; stepNum: number }[];
    exams: { level: TopicLevel; globalIndex: number }[];
    doneInStage: number;
    totalInStage: number;
  }[] = [];

  visibleEntries.forEach((entry) => {
    const stage = entry.level.stageLabel ?? null;
    let group = groupedStages[groupedStages.length - 1];
    if (!group || group.stage !== stage) {
      group = {
        stage,
        lessons: [],
        exams: [],
        doneInStage: 0,
        totalInStage: 0,
      };
      groupedStages.push(group);
    }
    group.totalInStage += 1;
    if (completedLevelIds.includes(entry.level.id)) {
      group.doneInStage += 1;
    }
    if (entry.level.isExam) {
      group.exams.push(entry);
    } else {
      group.lessons.push({
        ...entry,
        stepNum: group.lessons.length + 1,
      });
    }
  });

  const sidebarContent = (
    <aside
      data-timer-ignore
      aria-label="Список уровней модуля"
      className="flex h-full w-[272px] shrink-0 flex-col border-r border-border-subtle bg-bg-elevated"
    >
      {/* Шапка сайдбара */}
      <div className="border-b border-border-subtle px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-base font-bold leading-tight text-text-primary">
              {sidebarTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!isTypingInspector && (
              <span className="tabular-nums text-xs text-text-muted">
                {doneCount}/{visibleEntries.length}
              </span>
            )}
            {onToggleCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label="Скрыть список уровней"
                title="Скрыть список уровней"
                className="hidden h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-surface-hover hover:text-text-primary lg:inline-flex"
              >
                <PanelLeftClose className="h-5 w-5" />
              </button>
            )}
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Закрыть список уровней"
                className="inline-flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-surface-hover hover:text-text-primary lg:hidden"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {!isTypingInspector && bestTimes.length > 0 && (
        <p className="border-b border-border-subtle px-4 py-2 text-sm text-text-secondary">
          Все рекорды вместе:{" "}
          <strong className="whitespace-nowrap text-text-primary tabular-nums">
            {formatRecordTime(bestTotal)}
          </strong>
        </p>
      )}

      {/* Тело сайдбара */}
      {isTypingInspector ? (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5 text-xs text-text-secondary">
          <div className="rounded-lg border border-border-subtle bg-bg-card p-3">
            <div className="flex items-center gap-1.5 font-semibold text-text-primary">
              <HelpCircle className="h-3.5 w-3.5 text-text-muted" />
              <span>Интерактивный справочник</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-text-muted">
              Нажимай любые клавиши на своей клавиатуре или кликай по схеме на
              экране — справа появится простое объяснение, палец и полезные
              сочетания.
            </p>
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <span className="px-1 text-[10.5px] font-semibold text-text-faint">
              Перейти к практике
            </span>
            <button
              type="button"
              onClick={() => {
                setTypingMode("keys");
                onCloseMobile?.();
              }}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-bg-card px-2.5 py-2 text-left text-xs font-medium text-text-primary transition-colors hover:bg-surface-hover"
            >
              <Keyboard className="h-3.5 w-3.5 text-text-muted" />
              <span>Изучение клавиш</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTypingMode("touch");
                onCloseMobile?.();
              }}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-border-subtle bg-bg-card px-2.5 py-2 text-left text-xs font-medium text-text-primary transition-colors hover:bg-surface-hover"
            >
              <Award className="h-3.5 w-3.5 text-text-muted" />
              <span>Слепая печать</span>
            </button>
          </div>
        </div>
      ) : hasStages ? (
        /* Структурированные карточки этапов: уроки + отделённый экзамен этапа */
        <nav className="flex-1 overflow-y-auto p-2.5">
          <div className="flex flex-col gap-3">
            {groupedStages.map((group, gIdx) => {
              const stageDone = group.doneInStage === group.totalInStage;
              return (
                <div
                  key={group.stage ?? `stage-${gIdx}`}
                  className="pb-1"
                >
                  {group.stage && (
                    <div className="mb-1 flex items-center justify-between gap-2 px-2 py-1">
                      <span className="text-sm font-bold text-text-primary">
                        {group.stage}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 tabular-nums text-[10.5px] font-medium",
                          stageDone ? "text-success" : "text-text-faint"
                        )}
                      >
                        {group.doneInStage}/{group.totalInStage}
                      </span>
                    </div>
                  )}

                  {/* Уроки этапа */}
                  <ul className="flex flex-col gap-0.5">
                    {group.lessons.map(({ level: lvl, globalIndex, stepNum }) => {
                      const isCurrent = globalIndex === currentIdx;
                      const isDone = completedLevelIds.includes(lvl.id);

                      return (
                        <li key={lvl.id}>
                          <button
                            ref={isCurrent ? activeItemRef : null}
                            type="button"
                            onClick={() => handleSelect(globalIndex)}
                            aria-current={isCurrent ? "step" : undefined}
                            className={cn(
                              "group flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm leading-snug transition-colors",
                              isCurrent
                                ? "bg-bg-card font-semibold text-text-primary shadow-card ring-1 ring-border-strong"
                                : isDone
                                  ? "text-text-muted hover:bg-surface-hover hover:text-text-primary"
                                  : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded tabular-nums text-[10.5px] transition-colors",
                                isCurrent
                                  ? "bg-accent font-semibold text-white"
                                  : isDone
                                    ? "text-success"
                                    : "text-text-faint group-hover:text-text-primary"
                              )}
                            >
                              {isDone ? (
                                <Check className="h-3 w-3 stroke-[2.5]" />
                              ) : (
                                stepNum
                              )}
                            </span>
                            <span className="min-w-0 flex-1">{lvl.title}</span>
                            <RecordTime ms={levelRecords[lvl.id]} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  {/* Экзамен этапа — визуально отделён чертой внизу карточки этапа */}
                  {group.exams.length > 0 && (
                    <div className="mt-1.5 border-t border-border-subtle/80 pt-1.5">
                      {group.exams.map(({ level: lvl, globalIndex }) => {
                        const isCurrent = globalIndex === currentIdx;
                        const isDone = completedLevelIds.includes(lvl.id);
                        return (
                          <button
                            key={lvl.id}
                            ref={isCurrent ? activeItemRef : null}
                            type="button"
                            onClick={() => handleSelect(globalIndex)}
                            aria-current={isCurrent ? "step" : undefined}
                            className={cn(
                              "group flex w-full cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium leading-snug transition-colors",
                              isCurrent
                                ? "bg-bg-card font-semibold text-text-primary shadow-card ring-1 ring-warning/60"
                                : isDone
                                  ? "text-success hover:bg-surface-hover"
                                  : "text-text-primary hover:bg-surface-hover"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded transition-colors",
                                isDone
                                  ? "bg-success/15 text-success"
                                  : "bg-warning/15 text-warning"
                              )}
                            >
                              {isDone ? (
                                <Check className="h-3 w-3 stroke-[2.5]" />
                              ) : (
                                <Award className="h-3 w-3" />
                              )}
                            </span>
                            <span className="min-w-0 flex-1">{lvl.title}</span>
                            <RecordTime ms={levelRecords[lvl.id]} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      ) : (
        /* Обычный список уровней для Блокнота / Windows / Браузера / Мыши / Тачпада */
        <nav className="flex-1 overflow-y-auto px-2 py-2">
          <ul className="flex flex-col gap-0.5">
            {visibleEntries.map(({ level: lvl, globalIndex }, idx) => {
              const isCurrent = globalIndex === currentIdx;
              const isDone = completedLevelIds.includes(lvl.id);
              return (
                <li key={lvl.id}>
                  <button
                    ref={isCurrent ? activeItemRef : null}
                    type="button"
                    onClick={() => handleSelect(globalIndex)}
                    aria-current={isCurrent ? "step" : undefined}
                    className={cn(
                      "group flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm leading-snug transition-colors",
                      isCurrent
                        ? "bg-bg-card font-semibold text-text-primary shadow-card ring-1 ring-border-subtle"
                        : isDone
                          ? "text-text-muted hover:bg-surface-hover hover:text-text-primary"
                          : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md tabular-nums text-[11px] transition-colors",
                        isCurrent
                          ? "bg-accent font-semibold text-white"
                          : isDone
                            ? "text-success"
                            : "text-text-faint group-hover:text-text-primary"
                      )}
                    >
                      {isDone ? (
                        <Check className="h-3 w-3 stroke-[2.5]" />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span className="min-w-0 flex-1">{lvl.title}</span>
                            <RecordTime ms={levelRecords[lvl.id]} />
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* Нижняя зона сайдбара (маскот-напарник) */}
      {footer && (
        <div className="border-t border-border-subtle bg-bg-card/60 px-3 py-2.5">
          {footer}
        </div>
      )}
    </aside>
  );

  return (
    <>
      {collapsed ? (
        <div className="hidden shrink-0 border-r border-border-subtle bg-bg-elevated p-2 lg:block">
          <button
            type="button"
            data-timer-ignore
            onClick={onToggleCollapsed}
            aria-label="Показать список уровней"
            title="Показать список уровней"
            className="flex w-16 cursor-pointer flex-col items-center gap-1 rounded-xl py-2.5 text-sm font-bold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
          >
            <PanelLeftOpen className="h-6 w-6 text-accent-soft" />
            Уровни
            {!isTypingInspector && (
              <span className="text-xs font-semibold text-text-muted">
                {doneCount} из {visibleEntries.length}
              </span>
            )}
          </button>
        </div>
      ) : (
        <div className="hidden lg:flex lg:shrink-0">{sidebarContent}</div>
      )}

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
