import { Fragment } from "react";
import { AlertCircle, CheckCircle2, Info, XCircle } from "lucide-react";
import { TOPIC_META, type TopicLevel } from "@/entities/level";
import type { VirtualModifierKey, VirtualModifiers } from "@/entities/session";
import { isTokenPressed } from "@/features/keyboard-engine";
import { cn } from "@/shared/lib";
import { Keycap, type KeycapState } from "@/shared/ui";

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

const HIGHLIGHT_REGEX =
  /((?:Ctrl|Win|Alt|Shift)(?:\s*\+\s*(?:Ctrl|Win|Alt|Shift|[A-Za-zА-Яа-я0-9]+))*|«[^»]+»|\b(?:Home|End|F5|F4|Tab|Enter|Backspace|Delete|Esc|ЛКМ|ПКМ|СКМ)\b)/g;

function HighlightedDescription({ text }: { text: string }) {
  const parts = text.split(HIGHLIGHT_REGEX);
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        HIGHLIGHT_REGEX.lastIndex = 0;
        const isMatch = HIGHLIGHT_REGEX.test(part);
        return isMatch ? (
          <span key={idx} className="font-medium text-[#818CF8]">
            {part}
          </span>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        );
      })}
    </>
  );
}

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

  const modifierTokens = level.keys.filter(
    (k) => !k.isText && MODIFIER_IDS.has(k.id as VirtualModifierKey)
  );
  const hasModifiers = modifierTokens.length > 0 && level.keys.length >= 2;
  const showStepGuide =
    hasModifiers && !examMode && statusKind !== "success";

  // Разбиваем level.keys на независимые пары/группы (по разделителям isText: «или», «->», «и»)
  const groupIndices: number[] = [];
  let currentGroup = 0;
  level.keys.forEach((k, i) => {
    if (k.isText) {
      groupIndices[i] = -1;
      currentGroup += 1;
    } else {
      groupIndices[i] = currentGroup;
    }
  });

  const groupHasModHeld = new Map<number, boolean>();
  level.keys.forEach((k, i) => {
    const g = groupIndices[i];
    if (g === -1) return;
    if (
      MODIFIER_IDS.has(k.id as VirtualModifierKey) &&
      isTokenPressed(k.id, pressedCodes, virtualModifiers)
    ) {
      groupHasModHeld.set(g, true);
    }
  });
  const anyGroupHasModHeld = Array.from(groupHasModHeld.values()).some(Boolean);

  const activeVirtualLabels = (
    Object.keys(virtualModifiers) as VirtualModifierKey[]
  )
    .filter((k) => virtualModifiers[k])
    .map((k) => MODIFIER_LABELS[k]);

  return (
    <section
      className={cn(
        "grid grid-cols-1 items-center gap-4 rounded-[14px] border bg-[#18181B] px-5 py-3.5 transition-all",
        level.topic !== "typing" && "lg:grid-cols-[1fr_auto]",
        statusKind === "success" &&
          "border-[#10B981] shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_14px_36px_-14px_rgba(16,185,129,0.25)]",
        statusKind === "error" &&
          "border-[#F43F5E] shadow-[0_0_0_1px_rgba(244,63,94,0.3)]",
        statusKind === "idle" && "border-[#27272A]"
      )}
    >
      <div>
        <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
          <span className="rounded-md border border-[#6366F1]/30 bg-[#6366F1]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#C7D2FE]">
            {topicTitle} · Уровень {level.order} / {totalInTopic}
          </span>

          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-xs",
              statusKind === "success" && "text-[#10B981]",
              statusKind === "error" && "text-[#F43F5E]",
              statusKind === "idle" && "text-[#A1A1AA]"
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

        <h1 className="mb-1 text-lg font-semibold tracking-tight text-[#FAFAFA]">
          {level.title}
        </h1>
        <p className="mb-1.5 max-w-[68ch] text-base leading-snug text-zinc-200">
          <HighlightedDescription text={level.desc} />
        </p>
        <p className="flex items-start gap-1.5 text-xs leading-snug text-[#71717A]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong className="font-medium text-[#A1A1AA]">
              Зачем в жизни:
            </strong>{" "}
            {level.life}
          </span>
        </p>
      </div>

      {/* Для модуля «Печать» скрываем правый блок комбинации */}
      {level.topic !== "typing" && (
        <div className="flex min-w-[280px] flex-col items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-4 py-3">
        <span className="text-[11px] uppercase tracking-wider text-[#71717A]">
          Целевая комбинация
        </span>

        <div className="flex flex-wrap items-start justify-center gap-2">
          {level.keys.map((token, idx) => {
            if (token.isText) {
              return (
                <span
                  key={`${token.id}-${idx}`}
                  className="mt-2.5 font-mono text-xs text-[#71717A]"
                >
                  {token.label}
                </span>
              );
            }

            const prev = idx > 0 ? level.keys[idx - 1] : null;
            const showPlus = idx > 0 && prev && !prev.isText;

            const pressed = isTokenPressed(
              token.id,
              pressedCodes,
              virtualModifiers
            );
            const masked = examMode && statusKind !== "success";
            const isMod = MODIFIER_IDS.has(token.id as VirtualModifierKey);
            const g = groupIndices[idx];
            const groupTokens = level.keys.filter(
              (_, i) => groupIndices[i] === g
            );
            const firstInGroup = groupTokens[0];
            const lastInGroup = groupTokens[groupTokens.length - 1];
            const thisGroupModHeld = groupHasModHeld.get(g) ?? false;
            const isFirstInGroup = firstInGroup === token;
            const isLastInGroup =
              lastInGroup === token && groupTokens.length >= 2;

            let state: KeycapState = "idle";
            if (statusKind === "success") {
              state = "success";
            } else if (pressed) {
              state = "active";
            } else if (showStepGuide) {
              if (anyGroupHasModHeld) {
                // Подсвечиваем только ту пару, в которой сейчас зажат модификатор
                state =
                  thisGroupModHeld && isLastInGroup ? "ready" : "muted";
              } else {
                state = isFirstInGroup ? "active" : "muted";
              }
            }

            let stepCaption: string | null = null;
            let stepCaptionColor = "text-[#71717A]";
            if (showStepGuide && groupTokens.length >= 2) {
              if (anyGroupHasModHeld) {
                if (thisGroupModHeld) {
                  if (pressed) {
                    stepCaption = "Удерживается";
                    stepCaptionColor = "text-[#818CF8]";
                  } else if (isLastInGroup) {
                    stepCaption = "Жми сейчас!";
                    stepCaptionColor = "text-amber-400";
                  }
                }
              } else {
                if (isFirstInGroup) {
                  stepCaption = "1. Зажми и держи";
                  stepCaptionColor = "text-[#818CF8]";
                } else if (isLastInGroup) {
                  stepCaption = "2. Нажми";
                  stepCaptionColor = "text-[#71717A]";
                }
              }
            }

            return (
              <Fragment key={`${token.id}-${idx}`}>
                {showPlus && (
                  <span className="mt-2.5 font-mono text-xs text-[#71717A]">
                    +
                  </span>
                )}
                <div className="flex flex-col items-center gap-1">
                  <Keycap
                    label={token.label}
                    size="lg"
                    pressed={pressed}
                    masked={masked}
                    clickable={isMod}
                    onClick={
                      isMod
                        ? () =>
                            onToggleVirtualModifier(
                              token.id as VirtualModifierKey
                            )
                        : undefined
                    }
                    title={
                      isMod
                        ? `Кликните, чтобы зафиксировать ${token.label} на 4 сек.`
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

        {activeVirtualLabels.length > 0 ? (
          <span className="text-center text-[11px] font-medium text-[#818CF8]">
            {activeVirtualLabels.join(" + ")} зажата — нажми вторую клавишу на
            клавиатуре
          </span>
        ) : !showStepGuide ? (
          <span className="text-center text-[11px] text-[#71717A]">
            Подсветка реагирует на реальную клавиатуру
          </span>
        ) : null}
      </div>
      )}
    </section>
  );
}
