import { Code2, Wrench } from "lucide-react";
import type { LabSection } from "@/entities/level";
import { cn } from "@/shared/lib";

interface LabBarProps {
  section: LabSection;
  onChange: (section: LabSection) => void;
}

const SECTIONS: { key: LabSection; label: string; icon: typeof Wrench }[] = [
  { key: "fixcode", label: "Почини код", icon: Wrench },
  { key: "languages", label: "Печатай код", icon: Code2 },
];

/** Верхняя панель вкладки «Код»: пояснение и переключатель разделов лаборатории. */
export function LabBar({ section, onChange }: LabBarProps) {
  return (
    <div className="border-b border-border-subtle bg-bg-secondary/60 px-3 py-2.5 sm:px-4">
      <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-text-primary">Код</h1>
            <p className="text-sm text-text-muted">
              Чини сломанные страницы и учись печатать код
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Что делаем с кодом"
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
                    active ? "text-text-primary" : "text-text-muted"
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
