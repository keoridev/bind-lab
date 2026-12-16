import { Keyboard, Maximize2 } from "lucide-react";
import { isKeyboardLockSupported } from "../model/captureMode";

interface CaptureModeBannerProps {
  onEnable: () => void;
}

/** Компактная полоса уведомления, пока Windows и браузер забирают сочетания себе. */
export function CaptureModeBanner({ onEnable }: CaptureModeBannerProps) {
  const supported = isKeyboardLockSupported();
  return (
    <div
      role="note"
      className="border-b border-warning/30 bg-warning/8 px-4 py-2 sm:px-5"
    >
      <div className="mx-auto flex w-full max-w-[1160px] flex-wrap items-center gap-2.5 text-xs text-text-primary">
        <Keyboard
          className="h-4 w-4 shrink-0 text-warning"
          aria-hidden="true"
        />
        <span className="min-w-[220px] flex-1 leading-snug text-text-secondary">
          <strong className="font-semibold text-text-primary">
            Системные клавиши перехватываются ОС.
          </strong>{" "}
          {supported
            ? "Включите полноэкранный режим тренажёра, чтобы Win и Ctrl работали внутри окна (выход — зажать Esc)."
            : "Для системных сочетаний используйте Chrome/Edge или нажимайте виртуальные модификаторы выше."}
        </span>
        {supported && (
          <button
            type="button"
            onClick={onEnable}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Включить режим
          </button>
        )}
      </div>
    </div>
  );
}
