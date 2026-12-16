import { FINGER_META, type FingerId } from "../model/typingData";

const ORDER: FingerId[] = ["lp", "lr", "lm", "li", "thumb", "ri", "rm", "rr", "rp"];

/** Легенда цветов: те же цвета, что на клавиатуре и на схеме рук. */
export function FingerLegend() {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-text-secondary" aria-label="Цвета пальцев">
      {ORDER.map((id) => (
        <li key={id} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: `var(${FINGER_META[id].colorVar})` }}
          />
          {FINGER_META[id].label}
        </li>
      ))}
    </ul>
  );
}
