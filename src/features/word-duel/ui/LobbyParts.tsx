import type { ReactNode } from "react";
import { cn } from "@/shared/lib";
import { avatarHue, avatarInitial } from "../model/avatar";
import { WORD_PACKS, type WordPackId } from "../model/wordPacks";

export function Avatar({ name, size = "md", px }: { name: string; size?: "md" | "lg"; /** Точный размер вместо обычного. */ px?: number }) {
  return (
    <span
      aria-hidden="true"
      style={{
        backgroundColor: `hsl(${avatarHue(name)} 60% 42%)`,
        ...(px ? { width: px, height: px, fontSize: px * 0.45 } : {}),
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white",
        size === "lg" ? "h-10 w-10 text-base" : "h-8 w-8 text-sm",
      )}
    >
      {avatarInitial(name)}
    </span>
  );
}

export function PlayerChip({ name, you, host, action }: { name: string; you?: boolean; host?: boolean; /** Кнопка справа. */ action?: ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-bg-elevated px-3 py-2">
      <Avatar name={name} />
      <span className="min-w-0 flex-1 truncate text-base font-semibold text-text-primary">{name}</span>
      {you && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-sm font-semibold text-text-primary">ты</span>}
      {host && <span className="rounded-full bg-warning/20 px-2 py-0.5 text-sm font-semibold text-warning">ведущий</span>}
      {action}
    </li>
  );
}

export function StepTitle({ n, children }: { n: number; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-white">
        {n}
      </span>
      <span className="text-base font-semibold text-text-primary">{children}</span>
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-bg-elevated p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-base font-semibold transition-colors",
            value === o.value ? "bg-bg-card text-text-primary shadow-card" : "text-text-secondary hover:text-text-primary",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PackPicker({ value, onChange }: { value: WordPackId; onChange: (id: WordPackId) => void }) {
  return (
    <div role="group" aria-label="Какие слова печатаем" className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
      {WORD_PACKS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onChange(p.id)}
          aria-pressed={value === p.id}
          className={cn(
            "flex cursor-pointer flex-col gap-0.5 rounded-xl border px-3 py-2.5 text-left transition-colors",
            value === p.id
              ? "border-accent bg-accent/10"
              : "border-border-subtle bg-bg-elevated hover:border-border-strong",
          )}
        >
          <span className="flex items-center justify-between gap-2 text-base font-bold text-text-primary">
            {p.title}
            <span className="rounded bg-bg-card px-1.5 py-px font-mono text-sm text-text-muted">{p.lang}</span>
          </span>
          <span className="text-base leading-snug text-text-muted">{p.desc}</span>
        </button>
      ))}
    </div>
  );
}
