import { Fragment } from "react";
import { AlertCircle, CheckCircle2, Info, XCircle } from "lucide-react";
import { TOPIC_META, type TopicLevel } from "@/entities/level";
import { isTokenPressed } from "@/features/keyboard-engine";
import { cn } from "@/shared/lib";
import { Keycap, type KeycapState } from "@/shared/ui";

interface TaskBannerProps {
  level: TopicLevel;
  totalInTopic: number;
  pressedCodes: Set<string>;
  examMode: boolean;
  winStickyActive: boolean;
  onToggleWinSticky: () => void;
  statusKind: "idle" | "success" | "error";
  statusText: string;
}

const MODIFIER_IDS = new Set(["ctrl", "shift", "alt", "meta"]);

export function TaskBanner({
  level,
  totalInTopic,
  pressedCodes,
  examMode,
  winStickyActive,
  onToggleWinSticky,
  statusKind,
  statusText,
}: TaskBannerProps) {
  const topicTitle = TOPIC_META[level.topic].title;

  const hasModifiers = level.keys.some((k) => !k.isText && MODIFIER_IDS.has(k.id));
  const modifierTokens = level.keys.filter(
    (k) => !k.isText && MODIFIER_IDS.has(k.id)
  );
  const anyModifierHeld = modifierTokens.some((k) =>
    isTokenPressed(k.id, pressedCodes, winStickyActive)
  );
  const showStepGuide =
    hasModifiers && !examMode && statusKind !== "success";

  return (
    <section
      className={cn(
        "grid grid-cols-1 items-center gap-4 rounded-[14px] border bg-[#18181B] px-5 py-4 transition-all lg:grid-cols-[1fr_auto]",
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

        <h1 className="mb-1 text-[18px] font-semibold tracking-tight text-[#FAFAFA]">
          {level.title}
        </h1>
        <p className="mb-1.5 max-w-[68ch] text-[13.5px] leading-relaxed text-[#A1A1AA]">
          {level.desc}
        </p>
        <p className="flex items-start gap-1.5 text-[12px] leading-snug text-[#71717A]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong className="font-medium text-[#A1A1AA]">
              Зачем в жизни:
            </strong>{" "}
            {level.life}
          </span>
        </p>
      </div>

      {/* Целевые кейкапы с пошаговым обучением «Зажать -> Нажать» */}
      <div className="flex min-w-[265px] flex-col items-center gap-2.5 rounded-xl border border-[#27272A] bg-[#09090B] px-4 py-3.5">
        <span className="text-[11px] uppercase tracking-wider text-[#71717A]">
          Целевая комбинация
        </span>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {level.keys.map((token, idx) => {
            if (token.isText) {
              return (
                <span
                  key={`${token.id}-${idx}`}
                  className="font-mono text-xs text-[#71717A]"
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
              winStickyActive
            );
            const masked = examMode && statusKind !== "success";
            const isMod = MODIFIER_IDS.has(token.id);

            let state: KeycapState = "idle";
            if (statusKind === "success") {
              state = "success";
            } else if (pressed) {
              state = "active";
            } else if (showStepGuide) {
              if (isMod) {
                state = anyModifierHeld ? "idle" : "active";
              } else {
                state = anyModifierHeld ? "ready" : "muted";
              }
            }

            return (
              <Fragment key={`${token.id}-${idx}`}>
                {showPlus && (
                  <span className="font-mono text-xs text-[#71717A]">+</span>
                )}
                <Keycap
                  label={token.label}
                  size="lg"
                  pressed={pressed}
                  masked={masked}
                  clickable={Boolean(token.clickable)}
                  onClick={token.clickable ? onToggleWinSticky : undefined}
                  title={
                    token.clickable
                      ? "Кликните для включения эмуляции клавиши Win"
                      : undefined
                  }
                  state={state}
                />
              </Fragment>
            );
          })}
        </div>

        {showStepGuide ? (
          <div className="flex items-center justify-center gap-3 text-[11px] font-medium">
            {anyModifierHeld ? (
              <>
                <span className="text-[#6366F1]">Удерживается</span>
                <span className="text-[#71717A]">→</span>
                <span className="text-amber-400">2. Жми сейчас!</span>
              </>
            ) : (
              <>
                <span className="text-[#6366F1]">1. Зажми и держи</span>
                <span className="text-[#71717A]">→</span>
                <span className="text-[#71717A]">2. Затем нажми</span>
              </>
            )}
          </div>
        ) : (
          <span className="text-center text-[11px] text-[#71717A]">
            Подсветка реагирует на реальную клавиатуру
          </span>
        )}
      </div>
    </section>
  );
}
