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

const LEFT_INDEX_CODES = new Set(["KeyF", "KeyG", "KeyR", "KeyT", "KeyV", "KeyB"]);
const RIGHT_INDEX_CODES = new Set(["KeyJ", "KeyH", "KeyU", "KeyY", "KeyM", "KeyN"]);
const LEFT_MIDDLE_CODES = new Set(["KeyD", "KeyE", "KeyC"]);
const RIGHT_MIDDLE_CODES = new Set(["KeyK", "KeyI", "Comma"]);
const LEFT_RING_CODES = new Set(["KeyS", "KeyW", "KeyX"]);
const RIGHT_RING_CODES = new Set(["KeyL", "KeyO", "Period"]);
const LEFT_PINKY_CODES = new Set(["KeyA", "KeyQ", "KeyZ", "ShiftLeft"]);
const RIGHT_PINKY_CODES = new Set(["Semicolon", "KeyP", "Slash", "Quote", "ShiftRight"]);

function TwoHandsGuide({ pressedCodes }: { pressedCodes: Set<string> }) {
  const hasAny = (set: Set<string>) =>
    Array.from(set).some((code) => pressedCodes.has(code));

  const lp = hasAny(LEFT_PINKY_CODES);
  const lr = hasAny(LEFT_RING_CODES);
  const lm = hasAny(LEFT_MIDDLE_CODES);
  const li = hasAny(LEFT_INDEX_CODES);
  const thumb = pressedCodes.has("Space");
  const ri = hasAny(RIGHT_INDEX_CODES);
  const rm = hasAny(RIGHT_MIDDLE_CODES);
  const rr = hasAny(RIGHT_RING_CODES);
  const rp = hasAny(RIGHT_PINKY_CODES);

  return (
    <div className="flex min-w-[280px] flex-col items-center gap-2 rounded-xl border border-[#27272A] bg-[#09090B] px-4 py-3">
      <span className="text-[11px] font-semibold text-[#C7D2FE]">
        Постановка рук: А (F) и О (J)
      </span>

      <svg
        viewBox="0 0 260 88"
        className="h-20 w-60 select-none"
        aria-label="Схема постановки рук на клавиатуре"
      >
        {/* Левая рука */}
        <rect x="20" y="48" width="76" height="32" rx="14" fill="#18181B" stroke="#27272A" strokeWidth="1.5" />
        {/* Левый мизинец (Ф/A) */}
        <rect x="22" y="18" width="13" height="34" rx="6.5" fill={lp ? "#F43F5E" : "#3F212B"} stroke="#F43F5E" strokeWidth="1.2" />
        {/* Левый безымянный (Ы/S) */}
        <rect x="39" y="10" width="13" height="42" rx="6.5" fill={lr ? "#F59E0B" : "#3B2E16"} stroke="#F59E0B" strokeWidth="1.2" />
        {/* Левый средний (В/D) */}
        <rect x="56" y="6" width="13" height="46" rx="6.5" fill={lm ? "#10B981" : "#15362B"} stroke="#10B981" strokeWidth="1.2" />
        {/* Левый указательный (А/F) — выделен как опорный */}
        <rect x="73" y="12" width="14" height="40" rx="7" fill={li ? "#38BDF8" : "#163547"} stroke="#38BDF8" strokeWidth="1.8" />
        <text x="80" y="34" textAnchor="middle" fill="#FAFAFA" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">А</text>
        {/* Левый большой (Пробел) */}
        <rect x="92" y="44" width="24" height="13" rx="6.5" transform="rotate(20 92 44)" fill={thumb ? "#6366F1" : "#25264A"} stroke="#6366F1" strokeWidth="1.2" />

        {/* Правая рука */}
        <rect x="164" y="48" width="76" height="32" rx="14" fill="#18181B" stroke="#27272A" strokeWidth="1.5" />
        {/* Правый большой (Пробел) */}
        <rect x="144" y="52" width="24" height="13" rx="6.5" transform="rotate(-20 144 52)" fill={thumb ? "#6366F1" : "#25264A"} stroke="#6366F1" strokeWidth="1.2" />
        {/* Правый указательный (О/J) — выделен как опорный */}
        <rect x="173" y="12" width="14" height="40" rx="7" fill={ri ? "#A78BFA" : "#2E2449"} stroke="#A78BFA" strokeWidth="1.8" />
        <text x="180" y="34" textAnchor="middle" fill="#FAFAFA" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">О</text>
        {/* Правый средний (Л/K) */}
        <rect x="191" y="6" width="13" height="46" rx="6.5" fill={rm ? "#10B981" : "#15362B"} stroke="#10B981" strokeWidth="1.2" />
        {/* Правый безымянный (Д/L) */}
        <rect x="208" y="10" width="13" height="42" rx="6.5" fill={rr ? "#F59E0B" : "#3B2E16"} stroke="#F59E0B" strokeWidth="1.2" />
        {/* Правый мизинец (Ж/;) */}
        <rect x="225" y="18" width="13" height="34" rx="6.5" fill={rp ? "#F43F5E" : "#3F212B"} stroke="#F43F5E" strokeWidth="1.2" />
      </svg>

      <span className="text-center font-mono text-[10.5px] text-[#A1A1AA]">
        Ф Ы В <strong className="text-sky-300">А</strong> ·{" "}
        <strong className="text-violet-300">О</strong> Л Д Ж · Пробел
      </span>
    </div>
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
  const nonModifierTokens = level.keys.filter(
    (k) => !k.isText && !MODIFIER_IDS.has(k.id as VirtualModifierKey)
  );
  const hasModifiers = modifierTokens.length > 0 && nonModifierTokens.length > 0;
  const anyModifierHeld = modifierTokens.some((k) =>
    isTokenPressed(k.id, pressedCodes, virtualModifiers)
  );
  const showStepGuide =
    hasModifiers && !examMode && statusKind !== "success";

  const activeVirtualLabels = (
    Object.keys(virtualModifiers) as VirtualModifierKey[]
  )
    .filter((k) => virtualModifiers[k])
    .map((k) => MODIFIER_LABELS[k]);

  const firstModId = modifierTokens[0]?.id;
  const firstNonModId = nonModifierTokens[0]?.id;

  return (
    <section
      className={cn(
        "grid grid-cols-1 items-center gap-4 rounded-[14px] border bg-[#18181B] px-5 py-3.5 transition-all lg:grid-cols-[1fr_auto]",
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

      {/* Для модуля «Печать» показываем SVG-схему постановки рук вместо кейкапов */}
      {level.topic === "typing" ? (
        <TwoHandsGuide pressedCodes={pressedCodes} />
      ) : (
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

            let stepCaption: string | null = null;
            let stepCaptionColor = "text-[#71717A]";
            if (showStepGuide) {
              if (token.id === firstModId) {
                stepCaption = anyModifierHeld
                  ? "Удерживается"
                  : "1. Зажми и держи";
                stepCaptionColor = "text-[#818CF8]";
              } else if (token.id === firstNonModId) {
                stepCaption = anyModifierHeld ? "Жми сейчас!" : "2. Нажми";
                stepCaptionColor = anyModifierHeld
                  ? "text-amber-400"
                  : "text-[#71717A]";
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
