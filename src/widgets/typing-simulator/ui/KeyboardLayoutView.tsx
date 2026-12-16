import { useState } from "react";
import { cn } from "@/shared/lib";
import { KEY_ZONES } from "../model/keyInfo";
import type { TypingLayout } from "../model/typingData";
import { FingerLegend } from "./FingerLegend";
import { KeyboardDeck } from "./KeyboardDeck";

/** «Устройство клавиатуры»: зоны и ряды, одна зона подсвечена, остальные приглушены. */
export function KeyboardLayoutView() {
  const [zoneId, setZoneId] = useState(KEY_ZONES[3].id);
  const [layout, setLayout] = useState<TypingLayout>("RU");
  const zone = KEY_ZONES.find((z) => z.id === zoneId) ?? KEY_ZONES[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Зоны клавиатуры" className="flex flex-wrap gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1">
          {KEY_ZONES.map((z) => (
            <button
              key={z.id}
              type="button"
              role="tab"
              aria-selected={z.id === zoneId}
              onClick={(e) => {
                e.currentTarget.blur();
                setZoneId(z.id);
              }}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                z.id === zoneId ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {z.title}
            </button>
          ))}
        </div>
        <div className="inline-flex rounded-lg border border-border-subtle bg-bg-elevated p-0.5 text-xs">
          {(["RU", "EN"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setLayout(l);
              }}
              className={cn(
                "rounded-md px-2.5 py-1 font-semibold",
                layout === l ? "bg-surface-hover text-text-primary" : "text-text-secondary hover:text-text-primary"
              )}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-bg-elevated px-6 py-5">
        <h2 className="text-lg font-semibold text-text-primary">{zone.title}</h2>
        <p className="mt-1 max-w-[70ch] text-sm leading-relaxed text-text-secondary">{zone.desc}</p>
      </div>

      <KeyboardDeck layout={layout} variant="full" focusCodes={zone.codes} />

      <FingerLegend />
    </div>
  );
}
