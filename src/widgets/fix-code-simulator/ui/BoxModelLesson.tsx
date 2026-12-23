import { useState } from "react";
import { cn } from "@/shared/lib";

const PADDING_OPTS = [0, 12, 24] as const;
const BORDER_OPTS = [0, 3, 6] as const;
const MARGIN_OPTS = [0, 14, 26] as const;

type BoxSizingMode = "content-box" | "border-box";

/** Интерактивная шпаргалка CSS Box Model: margin → border → padding → content. */
export function BoxModelLesson() {
  const [margin, setMargin] = useState<number>(14);
  const [border, setBorder] = useState<number>(3);
  const [padding, setPadding] = useState<number>(12);
  const [boxSizing, setBoxSizing] = useState<BoxSizingMode>("border-box");

  const baseWidth = 220;
  const totalWidth =
    boxSizing === "border-box"
      ? baseWidth
      : baseWidth + padding * 2 + border * 2;
  const innerContentWidth =
    boxSizing === "border-box"
      ? Math.max(80, baseWidth - padding * 2 - border * 2)
      : baseWidth;

  const cssCode = `.card {
  width: ${baseWidth}px;
  box-sizing: ${boxSizing};
  padding: ${padding}px;
  border: ${border}px solid #f59e0b;
  margin: ${margin}px;
}`;

  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      {/* Легенда слоёв коробки */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 font-semibold text-warning ring-1 ring-amber-500/40">
          margin — внешний отступ
        </span>
        <span className="rounded-full bg-yellow-500/20 px-2.5 py-0.5 font-semibold text-warning ring-1 ring-yellow-500/40">
          border — рамка
        </span>
        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-success ring-1 ring-emerald-500/40">
          padding — внутренний отступ
        </span>
        <span className="rounded-full bg-blue-500/20 px-2.5 py-0.5 font-semibold text-accent-soft ring-1 ring-blue-500/40">
          content — текст / картинка
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Живая диаграмма коробки */}
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-border-subtle bg-bg-primary/60 p-4">
          {/* Слой Margin */}
          <div
            className="relative mt-5 flex items-center justify-center rounded-xl border border-dashed border-amber-500/70 bg-amber-500/10 transition-all duration-200"
            style={{ padding: `${margin}px` }}
          >
            <span className="pointer-events-none absolute -top-5 left-1 whitespace-nowrap font-mono text-[10px] font-semibold text-warning">
              margin: {margin}px
            </span>

            {/* Слой Border */}
            <div
              className="relative rounded-lg bg-yellow-500/25 transition-all duration-200"
              style={{
                border: `${border}px solid #f59e0b`,
                width: `${totalWidth}px`,
                boxSizing: "border-box",
              }}
            >
              {/* Слой Padding */}
              <div
                className="relative rounded-md bg-emerald-500/20 transition-all duration-200"
                style={{ padding: `${padding}px` }}
              >
                {padding > 0 && (
                  <span className="pointer-events-none absolute top-0.5 left-1.5 font-mono text-[9.5px] leading-none font-semibold text-text-primary">
                    padding: {padding}px
                  </span>
                )}

                {/* Слой Content */}
                <div className="flex min-h-[56px] flex-col items-center justify-center rounded bg-blue-500/25 px-2 py-2 text-center ring-1 ring-blue-400/50">
                  <span className="text-xs font-bold text-text-primary">
                    Контент
                  </span>
                  <span className="font-mono text-[10px] text-text-primary">
                    ширина текста: {innerContentWidth}px
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-text-secondary">
            <span>
              Итоговая ширина карточки:{" "}
              <strong
                className={cn(
                  "font-mono",
                  totalWidth > baseWidth ? "text-warning" : "text-success"
                )}
              >
                {totalWidth}px
              </strong>
            </span>
            <span className="text-text-faint">·</span>
            <span>
              {boxSizing === "border-box"
                ? "border-box держит ширину ровно 220px"
                : `content-box раздул карточку на +${totalWidth - baseWidth}px`}
            </span>
          </div>
        </div>

        {/* Управление свойствами и живой CSS */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <ControlRow
              label="padding (внутри)"
              values={PADDING_OPTS}
              active={padding}
              onPick={setPadding}
            />
            <ControlRow
              label="border (рамка)"
              values={BORDER_OPTS}
              active={border}
              onPick={setBorder}
            />
            <ControlRow
              label="margin (снаружи)"
              values={MARGIN_OPTS}
              active={margin}
              onPick={setMargin}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-[126px] shrink-0 text-[11.5px] text-text-secondary">
                box-sizing
              </span>
              {(["border-box", "content-box"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={boxSizing === mode}
                  onClick={() => setBoxSizing(mode)}
                  className={cn(
                    "cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors",
                    boxSizing === mode
                      ? "border-accent bg-accent text-white"
                      : "border-border-subtle bg-bg-primary/60 text-text-secondary hover:text-text-primary"
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <p className="rounded-lg bg-accent/10 px-3 py-2 text-[12.5px] leading-snug text-text-primary">
            <strong>padding</strong> даёт воздух <em>внутри</em> рамки, чтобы
            текст не прилипал к краям. <strong>margin</strong> отталкивает{" "}
            <em>соседей снаружи</em>. А <strong>box-sizing: border-box</strong>{" "}
            не даёт карточке раздуваться шире заданного <code>width</code>.
          </p>

          <pre className="overflow-x-auto rounded-lg bg-bg-primary/80 p-3 font-mono text-[12px] leading-relaxed text-text-primary">
            {cssCode}
          </pre>
        </div>
      </div>
    </div>
  );
}

function ControlRow({
  label,
  values,
  active,
  onPick,
}: {
  label: string;
  values: readonly number[];
  active: number;
  onPick: (v: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-[126px] shrink-0 text-[11.5px] text-text-secondary">
        {label}
      </span>
      {values.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={active === v}
          onClick={() => onPick(v)}
          className={cn(
            "cursor-pointer rounded-md border px-2.5 py-0.5 font-mono text-[11px] transition-colors",
            active === v
              ? "border-accent bg-accent text-white"
              : "border-border-subtle bg-bg-primary/60 text-text-secondary hover:text-text-primary"
          )}
        >
          {v}px
        </button>
      ))}
    </div>
  );
}
