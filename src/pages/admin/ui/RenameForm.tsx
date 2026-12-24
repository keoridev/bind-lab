import { type FormEvent, useState } from "react";
import { PLAYER_NAME_MAX } from "@/shared/lib";
import { btnMain, btnPlain } from "./styles";

interface RenameFormProps {
  name: string;
  busy: boolean;
  onSave: (to: string) => void;
  onCancel: () => void;
}

export function RenameForm({ name, busy, onSave, onCancel }: RenameFormProps) {
  const [value, setValue] = useState(name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave(value);
  };
  return (
    <form onSubmit={submit} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <input
        autoFocus
        value={value}
        maxLength={PLAYER_NAME_MAX}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel();
        }}
        aria-label="Новое имя"
        className="h-10 min-w-32 flex-1 rounded-lg border border-border-strong bg-bg-primary px-3 text-base text-text-primary"
      />
      <button type="submit" disabled={busy || !value.trim()} className={btnMain}>
        Сохранить
      </button>
      <button type="button" onClick={onCancel} className={btnPlain}>
        Отмена
      </button>
    </form>
  );
}
