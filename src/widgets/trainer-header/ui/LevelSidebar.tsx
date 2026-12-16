import { type ReactNode, useEffect, useRef } from "react";
import { Award, Check, HelpCircle, Keyboard, X } from "lucide-react";
import {
  LEVELS_BY_TOPIC,
  TOPIC_COLOR_CLASSES,
  TOPIC_META,
  type TopicLevel,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib";

interface LevelSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  footer?: ReactNode;
}

export function LevelSidebar({
  mobileOpen = false,
  onCloseMobile,
  footer,
}: LevelSidebarProps) {
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const typingMode = useSessionStore((s) => s.typingMode);
  const topicIndices = useSessionStore((s) => s.topicIndices);
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const goToLevel = useSessionStore((s) => s.goToLevel);
  const setTypingMode = useSessionStore((s) => s.setTypingMode);

  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const allTopicLevels = LEVELS_BY_TOPIC[activeTopic] ?? LEVELS_BY_TOPIC.typing;
  const currentIdx = topicIndices[activeTopic] ?? 0;

  // В модуле «Печать» показываем только уровни активного курса («Изучение клавиш» или «Слепая печать»)
  const isTypingInspector =
    activeTopic === "typing" && typingMode === "inspector";

  const visibleEntries: { level: TopicLevel; globalIndex: number }[] =
    activeTopic === "typing" && !isTypingInspector
      ? allTopicLevels
          .map((level, globalIndex) => ({ level, globalIndex }))
          .filter((entry) => entry.level.typingTrack === typingMode)
      : allTopicLevels.map((level, globalIndex) => ({ level, globalIndex }));

  const doneCount = visibleEntries.filter((e) =>
    completedLevelIds.includes(e.level.id)
  ).length;
  const progressPct =
    visibleEntries.length > 0
      ? Math.round((doneCount / visibleEntries.length) * 100)
      : 0;
  const topicColor = TOPIC_COLOR_CLASSES[activeTopic];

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
    onCloseMobile?.();
  };

  // Группировка по этапам (если у уровней есть stageLabel)
  const groupedStages: {
    stage: string | null;
    items: { level: TopicLevel; globalIndex: number; localOrder: number }[];
  }[] = [];

  visibleEntries.forEach((entry, idx) => {
    const stage = entry.level.stageLabel ?? null;
    const last = groupedStages[groupedStages.length - 1];
    if (last && last.stage === stage) {
      last.items.push({ ...entry, localOrder: idx + 1 });
    } else {
      groupedStages.push({
        stage,
        items: [{ ...entry, localOrder: idx + 1 }],
      });
    }
  });

  const sidebarContent = (
    <aside
      data-timer-ignore
      aria-label="Список уровней модуля"
      className="flex h-full w-[256px] shrink-0 flex-col border-r border-border-subtle bg-bg-elevated"
    >
      {/* Шапка сайдбара: название режима/модуля и прогресс */}
      <div className="border-b border-border-subtle px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className={cn("h-2 w-2 shrink-0 rounded-full", topicColor.dot)}
            />
            <span className="truncate text-xs font-semibold uppercase tracking-wider text-text-primary">
              {sidebarTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {!isTypingInspector && (
              <span className="font-mono text-xs text-text-muted">
                {doneCount}/{visibleEntries.length}
              </span>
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

        {!isTypingInspector && (
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
            <div
              style={{ width: `${progressPct}%` }}
              className={cn(
                "h-full rounded-full transition-all duration-300",
                progressPct >= 100 ? "bg-success" : topicColor.dot
              )}
            />
          </div>
        )}
      </div>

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
            <span className="px-1 text-[10.5px] font-semibold uppercase tracking-wider text-text-faint">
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
      ) : (
        <nav className="flex-1 overflow-y-auto px-2 py-2">
          <div className="flex flex-col gap-3">
            {groupedStages.map((group, gIdx) => (
              <div key={group.stage ?? `group-${gIdx}`}>
                {group.stage && (
                  <div className="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-faint">
                    {group.stage}
                  </div>
                )}
                <ul className="flex flex-col gap-0.5">
                  {group.items.map(({ level: lvl, globalIndex, localOrder }) => {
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
                            "group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                            isCurrent
                              ? "bg-bg-card font-semibold text-text-primary shadow-card ring-1 ring-border-subtle"
                              : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold transition-colors",
                              isDone
                                ? "bg-success/15 text-success"
                                : isCurrent
                                  ? "bg-accent text-white"
                                  : lvl.isExam
                                    ? "bg-warning/15 text-warning"
                                    : "bg-surface-hover text-text-muted group-hover:text-text-primary"
                            )}
                          >
                            {isDone ? (
                              <Check className="h-3 w-3 stroke-[2.5]" />
                            ) : lvl.isExam ? (
                              <Award className="h-3 w-3" />
                            ) : (
                              String(localOrder).padStart(2, "0")
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            {lvl.title}
                          </span>
                          {lvl.isExam && !isDone && (
                            <span className="shrink-0 rounded bg-warning/12 px-1.5 py-0.5 text-[10px] font-semibold text-warning">
                              Тест
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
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
      <div className="hidden lg:flex lg:shrink-0">{sidebarContent}</div>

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
