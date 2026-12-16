import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, CheckCircle2, Info, XCircle } from "lucide-react";
import {
  getLevelTier,
  TIER_LABELS,
  TOPIC_COLOR_CLASSES,
  TOPIC_META,
  type TopicLevel,
} from "@/entities/level";
import type { VirtualModifierKey, VirtualModifiers } from "@/entities/session";
import { isTokenPressed } from "@/features/keyboard-engine";
import { cn } from "@/shared/lib";
import { Keycap, type KeycapState } from "@/shared/ui";
import { computeStepStates, type GroupProgress } from "../lib/stepProgress";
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


export function TaskBanner({
  level,
  totalInTopic,
  pressedCodes,
  examMode,
  virtualModifiers,
  onToggleVirtualModifier,
  statusKind,
  statusText,
}: TaskBannerProps) {
  const topicTitle = TOPIC_META[level.topic].title;
  const topicColor = TOPIC_COLOR_CLASSES[level.topic];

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
  // Комбинации, которые уже нажимались (нужно для вариантов «или», где зелёный гаснет)
  const [seenGroups, setSeenGroups] = useState<Set<number>>(() => new Set());
  const flashTimerRef = useRef<number | null>(null);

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

  // Отслеживаем полное нажатие комбинации в группе (шага): состояние выводится из потока нажатий
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (statusKind === "success" || groups.length === 0) return;

    if (isSequential) {
      if (activeStepIndex >= 0 && activeStepIndex < groups.length) {
        const activeGroup = groups[activeStepIndex];
        const allPressed = activeGroup.tokens.every((t) =>
          isTokenPressed(t.id, pressedCodes, virtualModifiers)
        );
        if (allPressed) {
          setCompletedGroups((prev) => {
            if (prev.has(activeStepIndex)) return prev;
            const next = new Set(prev);
            next.add(activeStepIndex);
            return next;
          });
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
        setCompletedGroups((prev) => {
          const next = new Set(prev);
          newlyDone.forEach((idx) => next.add(idx));
          return next;
        });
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
        setFlashedGroup(g.index);
        setSeenGroups((prev) => (prev.has(g.index) ? prev : new Set(prev).add(g.index)));
        if (flashTimerRef.current !== null) {
          window.clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = window.setTimeout(() => {
          setFlashedGroup(null);
        }, 550);
        break;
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
  /* eslint-enable react-hooks/set-state-in-effect */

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

  const stepStates = computeStepStates(
    level.steps,
    groups.map((g) => ({ labels: g.tokens.map((t) => t.label) })),
    groups.map((g): GroupProgress => {
      if (completedGroups.has(g.index) || seenGroups.has(g.index)) return "done";
      return g.tokens.some((t) =>
        isTokenPressed(t.id, pressedCodes, virtualModifiers)
      )
        ? "touched"
        : "none";
    }),
    statusKind === "success"
  );
  const tier = getLevelTier(level.order, totalInTopic);
  const isPointerTopic = level.topic === "mouse" || level.topic === "touchpad";

  return (
    <section
      className={cn(
        "grid grid-cols-1 items-center gap-4 rounded-[14px] border bg-bg-card shadow-card px-5 py-3.5 transition-all",
        level.topic !== "typing" && "lg:grid-cols-[1fr_auto]",
        statusKind === "success" &&
          "border-success shadow-[0_0_0_1px_color-mix(in_oklab,var(--bl-success)_35%,transparent),0_14px_36px_-14px_color-mix(in_oklab,var(--bl-success)_25%,transparent)]",
        statusKind === "error" &&
          "border-error shadow-[0_0_0_1px_color-mix(in_oklab,var(--bl-error)_30%,transparent)]",
        statusKind === "idle" && "border-border-subtle"
      )}
    >
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold text-text-primary",
              topicColor.border,
              topicColor.bg
            )}
          >
            <span
              aria-hidden="true"
              className={cn("h-2 w-2 rounded-full", topicColor.dot)}
            />
            {topicTitle} · Уровень {level.order} / {totalInTopic}
          </span>

          <span
            title="Ступень сложности: модуль идёт от простого к сложному"
            className={cn(
              "rounded-md border px-2 py-0.5 text-[11px] font-medium",
              tier === "beginner" && "border-success/40 bg-success/10 text-success",
              tier === "confident" && "border-warning/40 bg-warning/10 text-warning",
              tier === "pro" && "border-error/40 bg-error/10 text-error"
            )}
          >
            {TIER_LABELS[tier]}
          </span>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs",
              statusKind === "success" && "text-success",
              statusKind === "error" && "text-error",
              statusKind === "idle" && "text-text-secondary"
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

        <h1 className="mb-1 text-lg font-semibold tracking-tight text-text-primary">
          {level.title}
        </h1>
        <ol className="mb-2 flex max-w-[72ch] flex-col gap-1.5" aria-label="Шаги задания">
          {level.steps.map((step, idx) => {
            const state = stepStates?.[idx] ?? "current";
            return (
            <li
              key={idx}
              aria-current={stepStates && state === "current" ? "step" : undefined}
              className={cn(
                "flex items-start gap-2.5 leading-snug transition-opacity",
                state === "current" && "text-base text-text-primary",
                state === "upcoming" && "text-base text-text-primary opacity-40",
                state === "done" && "text-sm text-text-muted"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  state === "done"
                    ? "bg-success/20 text-success"
                    : "bg-accent text-white"
                )}
              >
                {state === "done" && stepStates ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  idx + 1
                )}
              </span>
              <span>
                <HighlightedDescription text={step} />
              </span>
            </li>
            );
          })}
        </ol>
        <p className="flex items-start gap-1.5 text-xs leading-snug text-text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong className="font-medium text-text-secondary">
              Зачем в жизни:
            </strong>{" "}
            {level.life}
          </span>
        </p>
      </div>

      {/* Для модуля «Печать» скрываем правый блок комбинации */}
      {isPointerTopic && (
        <div className="flex min-w-[280px] flex-col items-center gap-2 rounded-xl border border-border-subtle bg-bg-primary px-4 py-3">
          <span className="text-[11px] uppercase tracking-wider text-text-muted">
            {level.topic === "mouse" ? "Действие мышью" : "Жест на тачпаде"}
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {level.keys.map((token, i) => (
              <Fragment key={token.id}>
                {i > 0 && (
                  <span aria-hidden="true" className="text-text-muted">
                    →
                  </span>
                )}
                <span className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-semibold text-text-primary">
                  {token.label}
                </span>
              </Fragment>
            ))}
          </div>
        </div>
      )}

      {level.topic !== "typing" && !isPointerTopic && (
        <div className="flex min-w-[280px] flex-col items-center gap-2 rounded-xl border border-border-subtle bg-bg-primary px-4 py-3">
        <span className="text-[11px] uppercase tracking-wider text-text-muted">
          Целевая комбинация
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
                                  ? `Кликните, чтобы зафиксировать ${token.label} на 8 сек.`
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
        ) : !showStepGuide ? (
          <span className="text-center text-[11px] text-text-muted">
            Подсветка реагирует на реальную клавиатуру
          </span>
        ) : null}
      </div>
      )}
    </section>
  );
}
