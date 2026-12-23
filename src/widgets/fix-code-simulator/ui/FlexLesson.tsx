import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { cn } from "@/shared/lib";
import {
  applyOption,
  buildFlexCss,
  cardCount,
  DEFAULT_FLEX,
  describeAxes,
  FLEX_STEPS,
  propValue,
  stateForStep,
  type FlexState,
} from "../model/flexLesson";
import { BOX_COLORS } from "../model/scene";

interface Person {
  name: string;
  role: string;
  initials: string;
  color: string;
  tall?: boolean;
}

const PEOPLE: Person[] = [
  { name: "Аня", role: "Дизайнер", initials: "А", color: "var(--bl-accent)" },
  { name: "Борис", role: "Фронтенд", initials: "Б", color: "var(--bl-accent-hover)" },
  { name: "Вера", role: "Тимлид", initials: "В", color: "var(--bl-accent)", tall: true },
  { name: "Глеб", role: "Тестер", initials: "Г", color: "var(--bl-accent-hover)" },
  { name: "Дина", role: "Аналитик", initials: "Д", color: "var(--bl-accent)" },
];

/** Текст с `code` внутри — без dangerouslySetInnerHTML */
function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((part, i) =>
        i % 2 ? (
          <code key={i} className="rounded bg-bg-primary/70 px-1 font-mono text-[12px] text-text-primary">
            {part}
          </code>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function Card({ p, showRole }: { p: Person; showRole: boolean }) {
  return (
    <div
      className="flex w-[104px] shrink-0 flex-col items-center gap-1 rounded-xl border border-border-subtle bg-bg-card px-2 py-2 text-center shadow-sm"
      style={{ borderTop: `3px solid ${p.color}`, minHeight: p.tall ? 120 : undefined }}
      data-testid="flex-card"
    >
      <div
        className="flex h-9 w-9 items-center justify-center rounded-full text-[15px] font-bold text-white"
        style={{ backgroundColor: p.color }}
        title="аватарка — внук: лежит внутри карточки"
      >
        {p.initials}
      </div>
      <div className="text-[12px] font-semibold leading-tight text-text-primary">{p.name}</div>
      {showRole && <div className="text-[10.5px] leading-tight text-text-muted">{p.role}</div>}
    </div>
  );
}

function Scene({ state, count }: { state: FlexState; count: number }) {
  const isFlex = state.display === "flex";
  const axes = describeAxes(state);
  const row = state.direction === "row";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-[11px]">
        <span className="rounded-full px-2 py-px font-semibold text-white" style={{ backgroundColor: BOX_COLORS.parent }}>
          родитель .team
        </span>
        <span className="rounded-full px-2 py-px font-semibold text-white" style={{ backgroundColor: BOX_COLORS.child }}>
          дети — карточки
        </span>
        <span className="rounded-full px-2 py-px font-semibold text-white" style={{ backgroundColor: BOX_COLORS.grandchild }}>
          внуки — аватарки
        </span>
      </div>

      {/* Наглядные оси Flexbox прямо над сценой */}
      {isFlex && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border-subtle bg-bg-primary/60 px-2.5 py-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-semibold text-blue-400">
            {row ? <ArrowRight className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
            Главная ось (justify-content)
          </span>
          <span className="text-text-faint">·</span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
            {row ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
            Поперечная ось (align-items)
          </span>
        </div>
      )}

      <div
        data-testid="flex-parent"
        className="relative overflow-visible rounded-xl border-2 border-dashed p-3"
        style={{
          borderColor: BOX_COLORS.parent,
          background: "color-mix(in srgb, " + BOX_COLORS.parent + " 8%, transparent)",
          display: state.display,
          flexDirection: state.direction,
          justifyContent: state.justify,
          alignItems: state.align,
          gap: state.gap,
          flexWrap: state.wrap,
          width: state.narrow ? 360 : "100%",
          maxWidth: "100%",
          ...(isFlex ? { minHeight: row ? 190 : count > 3 ? 560 : 420 } : { minHeight: 0 }),
          transition: "all .25s ease",
        }}
      >
        {PEOPLE.slice(0, count).map((p) => (
          <Card key={p.name} p={p} showRole />
        ))}

      </div>

      {axes ? (
        <p className="text-[12px] text-text-secondary" data-testid="flex-axes">
          <b className="text-accent-soft">Главная ось</b> {axes.main} · <b className="text-text-primary">поперечная ось</b>{" "}
          {axes.cross}
        </p>
      ) : (
        <p className="text-[12px] text-text-muted">Оси появятся, как только родитель станет flex.</p>
      )}
    </div>
  );
}

/** Объяснение Flexbox на живых карточках (не игра): крутишь свойство — родитель расставляет детей. */
export function FlexLesson() {
  const [stepIndex, setStepIndex] = useState(0);
  const [state, setState] = useState<FlexState>(DEFAULT_FLEX);
  const step = FLEX_STEPS[stepIndex];

  const goTo = (i: number) => {
    setStepIndex(i);
    setState((prev) => stateForStep(prev, i));
  };

  const css = useMemo(() => buildFlexCss(state), [state]);
  const current = step.options?.find((o) => step.prop && o.value === propValue(state, step.prop));
  const isFree = step.id === "free";

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Уроки Flexbox">
        {FLEX_STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={i === stepIndex}
            onClick={() => goTo(i)}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-[12px] font-semibold transition-colors",
              i === stepIndex
                ? "border-accent bg-accent text-white"
                : "border-border-subtle text-text-secondary hover:text-text-primary",
            )}
          >
            <span className="mr-1 opacity-60">{i + 1}</span>
            {s.tab}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Scene state={state} count={cardCount(step.id)} />

        <div className="flex flex-col gap-3">
          <div>
            <h3 className="text-[14px] font-bold text-text-primary">{step.title}</h3>
            <p className="mt-1 text-[13px] leading-snug text-text-secondary">
              <RichText text={step.intro} />
            </p>
          </div>

          {step.prop && step.options && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                {step.options.map((o) => {
                  const active = propValue(state, step.prop!) === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setState((prev) => applyOption(prev, step.prop!, o.value))}
                      className={cn(
                        "cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[12px] transition-colors",
                        active
                          ? "border-accent bg-accent text-white"
                          : "border-border-subtle bg-bg-primary/60 text-text-primary hover:border-accent/60",
                      )}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
              {current && (
                <p className="rounded-lg bg-accent/10 px-3 py-2 text-[13px] leading-snug text-text-primary" data-testid="flex-explain">
                  {current.explain}
                </p>
              )}
            </div>
          )}

          {isFree && (
            <div className="flex flex-col gap-2">
              <FreeControls state={state} onChange={setState} />
            </div>
          )}

          <pre tabIndex={0} className="overflow-x-auto rounded-lg bg-bg-primary/80 p-3 font-mono text-[12.5px] leading-relaxed text-text-primary" data-testid="flex-css">
            {css}
          </pre>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => goTo(stepIndex - 1)}
              className="cursor-pointer rounded-lg border border-border-subtle px-3 py-1 text-[12px] text-text-secondary disabled:cursor-default disabled:opacity-40"
            >
              ← Назад
            </button>
            <button
              type="button"
              disabled={stepIndex === FLEX_STEPS.length - 1}
              onClick={() => goTo(stepIndex + 1)}
              className="cursor-pointer rounded-lg bg-accent px-3 py-1 text-[12px] font-semibold text-white disabled:cursor-default disabled:opacity-40"
            >
              Дальше →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FreeControls({ state, onChange }: { state: FlexState; onChange: (s: FlexState) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {FLEX_STEPS.filter((s) => s.prop && s.options).map((s) => (
        <div key={s.id} className="flex flex-wrap items-center gap-1.5">
          <span className="w-[116px] shrink-0 font-mono text-[11px] text-text-muted">{s.cssName}</span>
          {s.options!.map((o) => {
            const active = propValue(state, s.prop!) === o.value;
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(applyOption(state, s.prop!, o.value))}
                className={cn(
                  "cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px]",
                  active ? "border-accent bg-accent text-white" : "border-border-subtle text-text-secondary hover:border-accent/60",
                )}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      ))}
      <label className="flex cursor-pointer items-center gap-2 text-[12px] text-text-secondary">
        <input type="checkbox" checked={state.narrow} onChange={(e) => onChange({ ...state, narrow: e.target.checked })} />
        Узкий родитель (чтобы увидеть перенос)
      </label>
    </div>
  );
}
