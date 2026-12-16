import { CircleHelp, Keyboard, Type } from "lucide-react";
import { useSessionStore, type TypingView } from "@/entities/session";
import { cn } from "@/shared/lib";
import { BlindTypingView, type TypingSimulatorProps } from "./BlindTypingView";
import { KeyboardLayoutView } from "./KeyboardLayoutView";
import { KeyInfoView } from "./KeyInfoView";

const VIEWS: { id: TypingView; title: string; hint: string; icon: typeof Type }[] = [
  { id: "blind", title: "Слепая печать", hint: "Курс, тест скорости и точности, подсветка пальцев", icon: Type },
  { id: "layout", title: "Устройство клавиатуры", hint: "Ряды, модификаторы и навигация", icon: Keyboard },
  { id: "keyinfo", title: "Что за клавиша?", hint: "Нажми любую клавишу и узнай о ней всё", icon: CircleHelp },
];

/**
 * Модуль «Печать»: три цели в одном месте. Прогресс уровней хранится в сторе,
 * поэтому переключение режима его не сбрасывает.
 */
export function TypingSimulator(props: TypingSimulatorProps) {
  const view = useSessionStore((s) => s.typingView);
  const setTypingView = useSessionStore((s) => s.setTypingView);

  return (
    <section className="flex flex-col gap-4 rounded-[14px] border border-border-subtle bg-bg-card p-5 shadow-card">
      <div role="tablist" aria-label="Цель" className="grid gap-2 sm:grid-cols-3">
        {VIEWS.map((v) => {
          const Icon = v.icon;
          const active = v.id === view;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={(e) => {
                e.currentTarget.blur();
                setTypingView(v.id);
              }}
              className={cn(
                "flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
                active
                  ? "border-accent/60 bg-accent/10"
                  : "border-border-subtle bg-bg-elevated hover:border-border-strong"
              )}
            >
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                  active ? "bg-accent text-white" : "bg-surface-hover text-text-secondary"
                )}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-text-primary">{v.title}</span>
                <span className="block truncate text-xs text-text-muted">{v.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {view === "blind" && <BlindTypingView {...props} />}
      {view === "layout" && <KeyboardLayoutView />}
      {view === "keyinfo" && <KeyInfoView />}
    </section>
  );
}
