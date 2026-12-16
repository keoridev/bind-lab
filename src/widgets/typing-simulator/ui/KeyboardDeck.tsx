import { cn } from "@/shared/lib";
import {
  ARROW_ROWS,
  FUNCTION_ROW,
  MAIN_ROWS,
  NAV_ROWS,
  type DeckKey,
} from "../model/keyboardDeck";
import { FINGER_META, type TypingLayout, type VirtualKeyDef } from "../model/typingData";

const UNIT = 40;
const GAP = 6;
const widthOf = (w: number) => Math.round(w * UNIT + (w - 1) * GAP);

export type DeckVariant = "main" | "full";

interface KeyboardDeckProps {
  layout: TypingLayout;
  variant?: DeckVariant;
  /** Красить клавиши в цвета пальцев */
  zones?: boolean;
  /** Клавиши, которые нужно нажать следующими (цель) */
  targetCodes?: string[];
  /** Физически нажатые сейчас */
  pressedCodes?: Set<string>;
  /** Выбранная клавиша (карточка) */
  selectedCode?: string | null;
  /** Клавиши, которые надо выделить (зона), остальные приглушаются */
  focusCodes?: string[] | null;
  capsOn?: boolean;
  onHover?: (key: VirtualKeyDef | null) => void;
  onSelect?: (key: VirtualKeyDef) => void;
  className?: string;
}

/** Единая клавиатура для всех режимов: цвета зон совпадают с рисунком рук. */
export function KeyboardDeck({
  layout,
  variant = "main",
  zones = true,
  targetCodes = [],
  pressedCodes,
  selectedCode,
  focusCodes,
  capsOn,
  onHover,
  onSelect,
  className,
}: KeyboardDeckProps) {
  const renderKey = (k: DeckKey, i: number) => {
    if (k.gap) {
      return <span key={`gap-${i}`} aria-hidden="true" style={{ width: widthOf(k.w) }} />;
    }
    const def = k.def;
    const meta = FINGER_META[def.finger];
    const isTarget = targetCodes.includes(def.code);
    const isPressed = pressedCodes?.has(def.code) ?? false;
    const isSelected = selectedCode === def.code;
    const dimmed = focusCodes ? !focusCodes.includes(def.code) : false;
    const label = layout === "RU" ? def.ru : def.en;
    const text = label.length === 1 ? label.toUpperCase() : label;
    const isCaps = def.code === "CapsLock" && capsOn;

    return (
      <button
        key={def.code}
        type="button"
        data-code={def.code}
        aria-label={text}
        aria-pressed={isSelected || undefined}
        onMouseEnter={() => onHover?.(def)}
        onMouseLeave={() => onHover?.(null)}
        onFocus={() => onHover?.(def)}
        onBlur={() => onHover?.(null)}
        onClick={(e) => {
          e.currentTarget.blur();
          onSelect?.(def);
        }}
        style={{ width: widthOf(k.w) }}
        className={cn(
          "relative flex h-10 shrink-0 select-none items-center justify-center rounded-lg border px-1 font-mono text-xs font-semibold transition-all duration-100",
          text.length > 4 && "text-[10px]",
          isTarget
            ? cn("z-10 scale-110 font-bold text-text-primary ring-4 ring-offset-1 ring-offset-bg-elevated", meta.targetClass)
            : isCaps
              ? "border-success bg-success/20 text-success"
              : zones
                ? cn(meta.zoneClass, "hover:brightness-110")
                : "border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong",
          dimmed && "opacity-25",
          isSelected && "z-10 ring-2 ring-text-primary ring-offset-1 ring-offset-bg-elevated",
          isPressed && "translate-y-[2px] brightness-125"
        )}
      >
        <span>{text}</span>
        {def.hasBump && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 h-[2px] w-3.5 rounded-full bg-current opacity-70"
          />
        )}
      </button>
    );
  };

  const row = (keys: DeckKey[], i: number) => (
    <div key={i} className="flex items-center gap-[6px]">
      {keys.map(renderKey)}
    </div>
  );

  return (
    <div
      className={cn(
        "flex w-full justify-center overflow-x-auto rounded-2xl border border-border-subtle bg-bg-elevated p-4",
        className
      )}
    >
      <div className="flex items-start gap-5">
        <div className="flex flex-col gap-[6px]">
          {variant === "full" && (
            <>
              {row(FUNCTION_ROW, -1)}
              <div className="h-1" />
            </>
          )}
          {MAIN_ROWS.map(row)}
        </div>
        {variant === "full" && (
          <div className="flex flex-col gap-[6px]">
            <div className="h-[50px]" aria-hidden="true" />
            {NAV_ROWS.map(row)}
            <div className="h-[6px]" aria-hidden="true" />
            {ARROW_ROWS.map(row)}
          </div>
        )}
      </div>
    </div>
  );
}
