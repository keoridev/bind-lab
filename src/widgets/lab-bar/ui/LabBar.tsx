import { Code2, FlaskConical, Wrench } from "lucide-react";
import type { LabSection } from "@/entities/level";
import { cn } from "@/shared/lib";

interface LabBarProps {
  section: LabSection;
  onChange: (section: LabSection) => void;
}

const SECTIONS: { key: LabSection; label: string; icon: typeof Wrench }[] = [
  { key: "fixcode", label: "Почини код", icon: Wrench },
  { key: "languages", label: "Код / Языки", icon: Code2 },
];

/** Верхняя панель вкладки «Тест»: пояснение и переключатель разделов лаборатории. */
export function LabBar({ section, onChange }: LabBarProps) {
  return (
    <div className="border-b border-border-subtle bg-bg-secondary/60 px-3 py-2.5 sm:px-4">
      <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-topic-fixcode/15 text-topic-fixcode-ink"
          >
            <FlaskConical className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-semibold text-text-primary">Тест</h1>
              <span className="rounded-full border border-border-subtle bg-bg-elevated px-1.5 py-px font-mono text-[9px] font-semibold uppercase leading-none tracking-wider text-text-muted">
                beta
              </span>
            </div>
            <p className="text-xs text-text-muted">
              Экспериментальный раздел — здесь тестируются новые фичи и механики
              BindLab
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Разделы лаборатории"
          className="inline-flex rounded-lg border border-border-subtle bg-bg-elevated p-0.5"
        >
          {SECTIONS.map(({ key, label, icon: Icon }) => {
            const active = key === section;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChange(key)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-bg-primary text-text-primary shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                <Icon
                  className={cn(
                    "h-3.5 w-3.5",
                    active ? "text-topic-fixcode-ink" : "text-text-muted"
                  )}
                />
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
