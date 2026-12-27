import { activeProfile, cn, PLAYER_NAME_MAX } from "@/shared/lib";
import { NAME_FIELD_ID, type usePlayerName } from "../model/usePlayerName";

export function NameField({ field }: { field: ReturnType<typeof usePlayerName> }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={NAME_FIELD_ID} className="text-lg font-bold">
        Как тебя зовут?
      </label>
      <input
        id={NAME_FIELD_ID}
        type="text"
        value={field.name}
        maxLength={PLAYER_NAME_MAX}
        autoComplete="off"
        placeholder="Напиши своё имя"
        aria-invalid={field.error}
        readOnly={Boolean(activeProfile()?.studentId)}
        onChange={(e) => field.change(e.target.value)}
        className={cn(
          "h-14 w-full rounded-xl border-2 bg-bg-elevated px-4 text-xl font-semibold placeholder:font-normal placeholder:text-text-faint focus:outline-none",
          field.error ? "border-error" : "border-border-strong focus:border-accent",
        )}
      />
      {field.error && <p className="text-base font-semibold text-error">Сначала напиши имя: так тебя узнают в игре.</p>}
    </div>
  );
}
