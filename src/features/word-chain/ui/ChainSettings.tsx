import { Minus, Plus } from "lucide-react";
import { cn } from "@/shared/lib";
import {
  clampTime,
  formatTimeChoice,
  TIME_MAX_SEC,
  TIME_MIN_SEC,
  TIME_PRESETS_SEC,
  TIME_STEP_SEC,
} from "../model/chainTime";
import { CHAIN_CATEGORIES, type ChainCategory } from "../model/dictionary";

interface ChainSettingsProps {
  timeSec: number;
  onTime: (sec: number) => void;
  category: ChainCategory;
  onCategory: (category: ChainCategory) => void;
  /** Сколько человек сыграет. */
  players: number;
}

const STEP_BUTTON =
  "inline-flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-strong bg-bg-elevated text-text-primary hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40";

/** Настройки партии: сколько времени каждому и какие слова называть. */
export function ChainSettings({ timeSec, onTime, category, onCategory, players }: ChainSettingsProps) {
  const change = (sec: number) => onTime(clampTime(sec));
  return (
    <>
      <div className="flex flex-col gap-2" role="group" aria-label="Время каждому на всю игру">
        <span className="text-base font-semibold text-text-primary">Время каждому на всю игру</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => change(timeSec - TIME_STEP_SEC)}
            disabled={timeSec <= TIME_MIN_SEC}
            aria-label={`Меньше на ${TIME_STEP_SEC} секунд`}
            className={STEP_BUTTON}
          >
            <Minus className="h-5 w-5" />
          </button>
          <output
            aria-live="polite"
            data-testid="chain-time"
            className="min-w-0 flex-1 text-center text-2xl font-extrabold text-text-primary tabular-nums"
          >
            {formatTimeChoice(timeSec)}
          </output>
          <button
            type="button"
            onClick={() => change(timeSec + TIME_STEP_SEC)}
            disabled={timeSec >= TIME_MAX_SEC}
            aria-label={`Больше на ${TIME_STEP_SEC} секунд`}
            className={STEP_BUTTON}
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {TIME_PRESETS_SEC.map((sec) => (
            <button
              key={sec}
              type="button"
              aria-pressed={timeSec === sec}
              onClick={() => change(sec)}
              className={cn(
                "min-h-11 cursor-pointer rounded-xl border text-base font-semibold",
                timeSec === sec
                  ? "border-accent bg-accent/10 text-text-primary"
                  : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary",
              )}
            >
              {formatTimeChoice(sec)}
            </button>
          ))}
        </div>
        {players > 2 && (
          <p className="text-base text-text-secondary" data-testid="chain-length">
            Вас {players}, партия займёт до {formatTimeChoice(Math.ceil((players * timeSec) / 60) * 60)}.
          </p>
        )}
      </div>

      <CategoryPicker value={category} onChange={onCategory} />
    </>
  );
}

/** Какие слова можно называть. */
export function CategoryPicker({
  value,
  onChange,
}: {
  value: ChainCategory;
  onChange: (category: ChainCategory) => void;
}) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Какие слова называем">
      <span className="text-base font-semibold text-text-primary">Какие слова называем</span>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHAIN_CATEGORIES.map((cat) => {
          const active = value === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(cat.id)}
              className={cn(
                "flex min-w-0 cursor-pointer flex-col gap-0.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors first:sm:col-span-2",
                active
                  ? "border-accent bg-accent/10 text-text-primary"
                  : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary",
              )}
            >
              <span className="text-base font-bold">{cat.title}</span>
              <span className="text-sm leading-snug text-text-muted">{cat.desc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
