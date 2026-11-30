import { Button } from "@heroui/react";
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
            onPress={onLoadRandom}
            startContent={<Shuffle className="h-3.5 w-3.5" />}
            className="bg-[#27272A]/70 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A]"
          >
            Случайный текст
          </Button>
          <Button
            size="sm"
            variant="flat"
            onPress={onLoadBuggy}
            startContent={
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            }
            className="bg-[#27272A]/70 text-xs font-medium text-[#FAFAFA] hover:bg-[#27272A]"
          >
            Текст с ошибкой
          </Button>
        </>
      )}
      <Button
        size="sm"
        variant="flat"
        onPress={onReset}
        startContent={<RotateCcw className="h-3.5 w-3.5 text-[#A1A1AA]" />}
        className="bg-[#27272A]/40 text-xs font-medium text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#FAFAFA]"
      >
        Сбросить уровень
      </Button>
    </div>
  );
}
