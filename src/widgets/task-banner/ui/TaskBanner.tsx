import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Lightbulb,
  RotateCcw,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  type TopicLevel,
} from "@/entities/level";
import type { VirtualModifierKey, VirtualModifiers } from "@/entities/session";
import { isTokenPressed } from "@/features/keyboard-engine";
import { cn } from "@/shared/lib";
import { Keycap, type KeycapState } from "@/shared/ui";
import { HighlightedDescription } from "./HighlightedDescription";

interface TaskBannerProps {
  level: TopicLevel;
  totalInTopic: number;
  pressedCodes: Set<string>;
  examMode: boolean;
  virtualModifiers: VirtualModifiers;
  onToggleVirtualModifier: (mod: VirtualModifierKey) => void;
  statusKind: "idle" | "success" | "error";
  statusText: string;
  canPrev?: boolean;
  canNext?: boolean;
  onPrevLevel?: () => void;
  onNextLevel?: () => void;
  /** Быстрый сброс уровня; не передаётся там, где у модуля свой сброс (например, «Почини код»). */
  onResetLevel?: () => void;
  /** Лучшее время этого уровня, уже строкой. */
  recordLabel?: string;
}

interface KeyGroup {
  index: number;
  tokens: TopicLevel["keys"];
  separatorBefore: string | null;
}

const MODIFIER_IDS = new Set<VirtualModifierKey>([
  "ctrl",
  "shift",
  "alt",
  "meta",
]);

const MODIFIER_LABELS: Record<VirtualModifierKey, string> = {
  ctrl: "Ctrl",
  shift: "Shift",
  alt: "Alt",
  meta: "Win",
};

/** Обычное состояние: говорить об этом ребёнку незачем, строку прячем. */
const IDLE_STATUS = "Выполни задачу";

export function TaskBanner({
  level,
  totalInTopic,
  pressedCodes,
  examMode,
  virtualModifiers,
  onToggleVirtualModifier,
  statusKind,
  statusText,
  canPrev = false,
  canNext = false,
  onPrevLevel,
  onNextLevel,
  onResetLevel,
  recordLabel,
}: TaskBannerProps) {

  // Разбиваем level.keys на логические группы по разделителям (isText: "->", "или", "и")
  const groups = useMemo<KeyGroup[]>(() => {
    const result: KeyGroup[] = [];
    let currentTokens: TopicLevel["keys"] = [];
    let pendingSep: string | null = null;

    for (const token of level.keys) {
      if (token.isText) {
        if (currentTokens.length > 0) {
          result.push({
            index: result.length,
            tokens: currentTokens,
            separatorBefore: pendingSep,
          });
          currentTokens = [];
        }
        pendingSep = token.label;
      } else {
        currentTokens.push(token);
      }
    }
    if (currentTokens.length > 0) {
      result.push({
        index: result.length,
        tokens: currentTokens,
        separatorBefore: pendingSep,
      });
    }
    return result;
  }, [level.keys]);

  const isSequential =
    groups.length > 1 && groups.some((g) => g.separatorBefore === "->");
  const isMultiGoal =
    !isSequential &&
    groups.length > 1 &&
    groups.some((g) => g.separatorBefore === "и");

  const [completedGroups, setCompletedGroups] = useState<Set<number>>(
    () => new Set()
  );
  const [flashedGroup, setFlashedGroup] = useState<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  // Подсказка и «читать полностью» привязаны к уровню: на новом уровне снова свёрнуты
  const [hintLevelId, setHintLevelId] = useState<string | null>(null);
  const [descLevelId, setDescLevelId] = useState<string | null>(null);
  const hintOpen = hintLevelId === level.id;
  const descOpen = descLevelId === level.id;
  const hintsLocked = examMode || Boolean(level.isExam);

  // Сбрасываем пройденные шаги при смене уровня
  useEffect(() => {
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    const id = window.setTimeout(() => {
      setCompletedGroups(new Set());
      setFlashedGroup(null);
    }, 0);
    return () => window.clearTimeout(id);
  }, [level.id]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const activeStepIndex = useMemo(() => {
    if (!isSequential) return -1;
    const next = groups.findIndex((g) => !completedGroups.has(g.index));
    return next === -1 ? groups.length : next;
  }, [isSequential, groups, completedGroups]);

  // Отслеживаем полное нажатие комбинации в группе (шага)
  useEffect(() => {
    if (statusKind === "success" || groups.length === 0) return;

    if (isSequential) {
      if (activeStepIndex >= 0 && activeStepIndex < groups.length) {
        const activeGroup = groups[activeStepIndex];
        const allPressed = activeGroup.tokens.every((t) =>
          isTokenPressed(t.id, pressedCodes, virtualModifiers)
        );
        if (allPressed) {
          const id = window.setTimeout(() => {
            setCompletedGroups((prev) => {
              if (prev.has(activeStepIndex)) return prev;
              const next = new Set(prev);
              next.add(activeStepIndex);
              return next;
            });
          }, 0);
          return () => window.clearTimeout(id);
        }
      }
      return;
    }

    if (isMultiGoal) {
      const newlyDone: number[] = [];
      for (const g of groups) {
        if (completedGroups.has(g.index)) continue;
        if (
          g.tokens.every((t) =>
            isTokenPressed(t.id, pressedCodes, virtualModifiers)
          )
        ) {
          newlyDone.push(g.index);
        }
      }
      if (newlyDone.length > 0) {
        const id = window.setTimeout(() => {
          setCompletedGroups((prev) => {
            const next = new Set(prev);
            newlyDone.forEach((idx) => next.add(idx));
            return next;
          });
        }, 0);
        return () => window.clearTimeout(id);
      }
      return;
    }

    // Одиночная комбинация или альтернативы ("или"): кратковременно подсвечиваем зелёным при срабатывании
    for (const g of groups) {
      if (
        g.tokens.length > 0 &&
        g.tokens.every((t) =>
          isTokenPressed(t.id, pressedCodes, virtualModifiers)
        )
      ) {
        const flashIndex = g.index;
        const id = window.setTimeout(() => {
          setFlashedGroup(flashIndex);
          if (flashTimerRef.current !== null) {
            window.clearTimeout(flashTimerRef.current);
          }
          flashTimerRef.current = window.setTimeout(() => {
            setFlashedGroup(null);
          }, 550);
        }, 0);
        return () => window.clearTimeout(id);
      }
    }
  }, [
    pressedCodes,
    virtualModifiers,
    groups,
    isSequential,
    isMultiGoal,
    activeStepIndex,
    completedGroups,
    statusKind,
  ]);

  const modifierTokens = level.keys.filter(
    (k) => !k.isText && MODIFIER_IDS.has(k.id as VirtualModifierKey)
  );
  const hasModifiers = modifierTokens.length > 0 && level.keys.length >= 2;
  const showStepGuide =
    hasModifiers && !examMode && statusKind !== "success";

  const groupModInfo = useMemo(() => {
    const map = new Map<
      number,
      { hasAnyHeld: boolean; allHeld: boolean; modIds: string[] }
    >();
    for (const g of groups) {
      const modTokens = g.tokens.filter((t) =>
        MODIFIER_IDS.has(t.id as VirtualModifierKey)
      );
      const nonModTokens = g.tokens.filter(
        (t) => !MODIFIER_IDS.has(t.id as VirtualModifierKey)
      );
      // Если все клавиши в группе — модификаторы (например Alt + Shift),
      // считаем модификатором первую, а второй — целевой клавишей
      const effectiveMods =
        nonModTokens.length === 0 && modTokens.length >= 2
          ? modTokens.slice(0, -1)
          : modTokens;
      const modIds = effectiveMods.map((t) => t.id);
      const hasAnyHeld = modIds.some((id) =>
        isTokenPressed(id, pressedCodes, virtualModifiers)
      );
      const allHeld =
        modIds.length > 0 &&
        modIds.every((id) =>
          isTokenPressed(id, pressedCodes, virtualModifiers)
        );
      map.set(g.index, { hasAnyHeld, allHeld, modIds });
    }
    return map;
  }, [groups, pressedCodes, virtualModifiers]);

  const anyActiveGroupHasModHeld = groups.some((g) => {
    if (isSequential && g.index !== activeStepIndex) return false;
    return groupModInfo.get(g.index)?.hasAnyHeld ?? false;
  });

  const activeVirtualLabels = (
    Object.keys(virtualModifiers) as VirtualModifierKey[]
  )
    .filter((k) => virtualModifiers[k])
    .map((k) => MODIFIER_LABELS[k]);

  return (
    <section
      className={cn(
        "border-b bg-bg-card transition-colors",
        statusKind === "success" && "border-success/60 bg-success/[0.04]",
        statusKind === "error" && "border-error/60 bg-error/[0.04]",
        statusKind === "idle" && "border-border-subtle"
      )}
    >
      <div
        className={cn(
          "mx-auto grid w-full max-w-[1160px] grid-cols-1 items-center gap-3 px-4 py-4",
          level.topic !== "typing" &&
            level.topic !== "fixcode" &&
            "lg:grid-cols-[1fr_auto]"
        )}
      >
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-3">
            {/* Навигация шагов с ровным выравниванием и хлебными крошками */}
            {onPrevLevel && onNextLevel && (
              <div
                data-timer-ignore
                className="inline-flex h-8 items-center rounded-md border border-border-subtle bg-bg-elevated"
              >
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={onPrevLevel}
                  title="Предыдущий уровень (Alt + P)"
                  aria-label="Предыдущий уровень"
                  className="inline-flex h-full w-8 cursor-pointer items-center justify-center rounded-l-md text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="flex h-full items-center border-x border-border-subtle px-3 text-sm font-semibold text-text-primary tabular-nums">
                  {level.order}/{totalInTopic}
                </span>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={onNextLevel}
                  title="Следующий уровень (Alt + N)"
                  aria-label="Следующий уровень"
                  className="inline-flex h-full w-8 cursor-pointer items-center justify-center rounded-r-md text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {(statusKind !== "idle" || statusText !== IDLE_STATUS) && (
            <div className="inline-flex items-center text-sm">
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium",
                  statusKind === "success" && "text-success",
                  statusKind === "error" && "text-error",
                  statusKind === "idle" && "text-text-muted"
                )}
              >
                {statusKind === "success" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : statusKind === "error" ? (
                  <XCircle className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                <span>{statusText}</span>
              </span>
            </div>
            )}

            <div data-timer-ignore className="ml-auto inline-flex flex-wrap items-center gap-1">
              {recordLabel && (
                <span
                  data-testid="level-record"
                  title="Твоё лучшее время на этом уровне"
                  className="mr-2 inline-flex items-center gap-1.5 text-sm text-text-secondary"
                >
                  <Trophy className="h-4 w-4 text-warning" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only">Рекорд</span>
                  <strong className="text-text-primary tabular-nums">{recordLabel}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  setHintLevelId((cur) => (cur === level.id ? null : level.id))
                }
                disabled={hintsLocked}
                aria-pressed={hintOpen}
                title={
                  hintsLocked
                    ? "В экзамене подсказки отключены"
                    : "Показать шаги уровня"
                }
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  hintOpen
                    ? "border-warning/50 bg-warning/15 text-warning"
                    : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                )}
              >
                <Lightbulb className="h-3 w-3" />
                Подсказка
              </button>
              {onResetLevel && (
                <button
                  type="button"
                  onClick={onResetLevel}
                  title="Начать уровень заново"
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-bg-elevated px-3 text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
                >
                  <RotateCcw className="h-3 w-3" />
                  Сбросить
                </button>
              )}
            </div>
          </div>

          <h1 className="text-xl font-bold tracking-tight text-text-primary sm:text-2xl">
            {level.title}
          </h1>
          <p
            data-clamped={!descOpen}
            className="kids-desc mt-1 max-w-[66ch] text-base leading-relaxed text-text-secondary"
          >
            <HighlightedDescription text={level.desc} />
          </p>
          {!descOpen && (
            <button
              type="button"
              data-timer-ignore
              onClick={() => setDescLevelId(level.id)}
              className="kids-only mt-0.5 cursor-pointer text-xs font-medium text-accent-soft hover:underline"
            >
              Читать полностью
            </button>
          )}
          {hintOpen && !hintsLocked && (
            <ol
              aria-label="Подсказка"
              className="mt-1.5 flex max-w-[66ch] list-decimal flex-col gap-1 rounded-lg border border-warning/40 bg-warning/10 py-2 pr-3 pl-7 text-[13px] leading-snug text-text-primary"
            >
              {level.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          <details className="group mt-1.5 text-sm leading-snug text-text-muted">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-text-muted transition-colors hover:text-text-secondary [&::-webkit-details-marker]:hidden">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>Зачем это нужно</span>
              <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
            </summary>
            <p className="mt-1 max-w-[66ch] pl-5">{level.life}</p>
          </details>
        </div>

        {/* Для модуля «Печать» скрываем правый блок комбинации */}
        {level.topic !== "typing" && level.topic !== "fixcode" && (
          <div className="flex min-w-[260px] flex-col items-center gap-2 px-4">
            <span className="text-sm font-medium text-text-muted">
              Что нажать
            </span>

        <div className="flex flex-wrap items-start justify-center gap-2">
          {groups.map((group) => {
            const isGroupDone =
              statusKind === "success" ||
              completedGroups.has(group.index) ||
              flashedGroup === group.index;
            const isFutureStep =
              isSequential &&
              statusKind !== "success" &&
              group.index > activeStepIndex;
            const modInfo = groupModInfo.get(group.index) ?? {
              hasAnyHeld: false,
              allHeld: false,
              modIds: [],
            };
            const prevGroupDone =
              group.index > 0 &&
              (statusKind === "success" ||
                completedGroups.has(group.index - 1));

            return (
              <Fragment key={`group-${group.index}`}>
                {group.separatorBefore && (
                  <span
                    className={cn(
                      "mt-2.5 font-mono text-xs transition-colors",
                      prevGroupDone ? "text-success" : "text-text-muted"
                    )}
                  >
                    {group.separatorBefore}
                  </span>
                )}

                <div className="flex flex-col items-center gap-1">
                  <div className="flex items-start gap-2">
                    {group.tokens.map((token, tIdx) => {
                      const rawPressed = isTokenPressed(
                        token.id,
                        pressedCodes,
                        virtualModifiers
                      );
                      const pressed = isFutureStep ? false : rawPressed;
                      const masked = examMode && statusKind !== "success";
                      const isMod = MODIFIER_IDS.has(
                        token.id as VirtualModifierKey
                      );
                      const isStepMod = modInfo.modIds.includes(token.id);
                      const isActionKey =
                        !isStepMod && group.tokens.length >= 2;

                      let state: KeycapState = "idle";
                      if (isGroupDone) {
                        state = "success";
                      } else if (isFutureStep) {
                        state = "muted";
                      } else if (pressed) {
                        state = "active";
                      } else if (showStepGuide) {
                        if (anyActiveGroupHasModHeld) {
                          if (modInfo.hasAnyHeld) {
                            if (isActionKey) {
                              state = modInfo.allHeld ? "ready" : "idle";
                            } else if (isStepMod) {
                              // Второй незажатый модификатор (например Shift в Ctrl+Shift+Esc)
                              state = "ready";
                            } else {
                              state = "muted";
                            }
                          } else {
                            state = "muted";
                          }
                        } else if (isStepMod) {
                          state = "active";
                        } else if (group.tokens.length >= 2) {
                          // Вторая клавиша не выключена — просто ждёт своей очереди
                          state = "idle";
                        }
                      }

                      let stepCaption: string | null = null;
                      let stepCaptionColor = "text-text-muted";
                      if (
                        showStepGuide &&
                        !isGroupDone &&
                        !isFutureStep &&
                        group.tokens.length >= 2
                      ) {
                        if (anyActiveGroupHasModHeld) {
                          if (modInfo.hasAnyHeld) {
                            if (pressed) {
                              stepCaption = "Удерживается";
                              stepCaptionColor = "text-accent-soft";
                            } else if (isStepMod) {
                              stepCaption = "Зажми тоже";
                              stepCaptionColor = "text-warning";
                            } else if (isActionKey && modInfo.allHeld) {
                              stepCaption = "Жми сейчас!";
                              stepCaptionColor = "text-warning";
                            } else if (isActionKey) {
                              stepCaption = "2. Нажми";
                              stepCaptionColor = "text-text-secondary";
                            }
                          }
                        } else {
                          if (isStepMod) {
                            stepCaption = "1. Зажми и держи";
                            stepCaptionColor = "text-accent-soft";
                          } else if (isActionKey) {
                            stepCaption = "2. Нажми";
                            stepCaptionColor = "text-text-secondary";
                          }
                        }
                      }

                      return (
                        <Fragment key={`${token.id}-${tIdx}`}>
                          {tIdx > 0 && (
                            <span
                              className={cn(
                                "mt-2.5 font-mono text-xs",
                                isGroupDone
                                  ? "text-success"
                                  : "text-text-muted"
                              )}
                            >
                              +
                            </span>
                          )}
                          <div className="flex flex-col items-center gap-1">
                            <Keycap
                              label={token.label}
                              size="lg"
                              pressed={pressed}
                              masked={masked}
                              clickable={isMod && !isFutureStep}
                              onClick={
                                isMod && !isFutureStep
                                  ? () =>
                                      onToggleVirtualModifier(
                                        token.id as VirtualModifierKey
                                      )
                                  : undefined
                              }
                              title={
                                isMod && !isFutureStep
                                  ? `Кликни, чтобы зафиксировать ${token.label} на 8 сек.`
                                  : undefined
                              }
                              state={state}
                            />
                            {stepCaption && (
                              <span
                                className={cn(
                                  "whitespace-nowrap text-[10.5px] font-medium",
                                  stepCaptionColor
                                )}
                              >
                                {stepCaption}
                              </span>
                            )}
                          </div>
                        </Fragment>
                      );
                    })}
                  </div>

                  {statusKind !== "success" &&
                    completedGroups.has(group.index) && (
                      <span className="inline-flex items-center gap-0.5 whitespace-nowrap text-[10.5px] font-medium text-success">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Готово
                      </span>
                    )}
                </div>
              </Fragment>
            );
          })}
        </div>

        {activeVirtualLabels.length > 0 ? (
          <span className="text-center text-[11px] font-medium text-accent-soft">
            {activeVirtualLabels.join(" + ")} зажата — нажми вторую клавишу на
            клавиатуре
          </span>
        ) : !showStepGuide &&
          level.topic !== "mouse" &&
          level.topic !== "touchpad" ? (
          <span
            data-kids-hide
            className="text-center text-[11px] text-text-muted"
          >
            Подсветка реагирует на реальную клавиатуру
          </span>
        ) : null}
      </div>
      )}
      </div>
    </section>
  );
}
