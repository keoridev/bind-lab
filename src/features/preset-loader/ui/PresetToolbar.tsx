import { Button } from "@/shared/ui";
import { AlertTriangle, Shuffle } from "lucide-react";

interface PresetToolbarProps {
  onLoadRandom: () => void;
  onLoadBuggy: () => void;
}

/** Готовые тексты для уровня. Сброс уровня — одна кнопка в баннере задания. */
export function PresetToolbar({ onLoadRandom, onLoadBuggy }: PresetToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        onClick={onLoadRandom}
        startContent={<Shuffle className="h-3.5 w-3.5" />}
      >
        Случайный текст
      </Button>
      <Button
        size="sm"
        onClick={onLoadBuggy}
        startContent={<AlertTriangle className="h-3.5 w-3.5 text-warning" />}
      >
        Текст с ошибкой
      </Button>
    </div>
  );
}
