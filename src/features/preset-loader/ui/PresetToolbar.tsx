import { Button } from "@/shared/ui";
import { AlertTriangle, RotateCcw, Shuffle } from "lucide-react";

interface PresetToolbarProps {
  showPresets?: boolean;
  onLoadRandom: () => void;
  onLoadBuggy: () => void;
  onReset: () => void;
}

export function PresetToolbar({
  showPresets = false,
  onLoadRandom,
  onLoadBuggy,
  onReset,
}: PresetToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {showPresets && (
        <>
          <Button
            size="sm"
            variant="flat"
            onClick={onLoadRandom}
            startContent={<Shuffle className="h-3.5 w-3.5" />}
            className="bg-border-subtle/70 text-xs font-medium text-text-primary hover:bg-border-subtle"
          >
            Случайный текст
          </Button>
          <Button
            size="sm"
            variant="flat"
            onClick={onLoadBuggy}
            startContent={
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            }
            className="bg-border-subtle/70 text-xs font-medium text-text-primary hover:bg-border-subtle"
          >
            Текст с ошибкой
          </Button>
        </>
      )}
      <Button
        size="sm"
        variant="flat"
        onClick={onReset}
        startContent={<RotateCcw className="h-3.5 w-3.5 text-text-secondary" />}
        className="bg-border-subtle/40 text-xs font-medium text-text-secondary hover:bg-border-subtle hover:text-text-primary"
      >
        Сбросить уровень
      </Button>
    </div>
  );
}
