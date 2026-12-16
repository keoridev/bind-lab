import { Keyboard, Maximize2, X } from "lucide-react";
import { isKeyboardLockSupported } from "../model/captureMode";

interface CaptureModeBannerProps {
  onEnable: () => void;
  onDismiss: () => void;
  /** Настольная версия: предлагаем системный перехват вместо полноэкранного режима. */
  desktop?: boolean;
}

/**
 * Тонкая полоса: Windows и браузер забирают сочетания себе, пока не включён режим тренажёра.
 * Занимает одну строку и закрывается крестиком.
 */
export function CaptureModeBanner({ onEnable, onDismiss, desktop = false }: CaptureModeBannerProps) {
  const supported = desktop || isKeyboardLockSupported();
  return (
    <div
      role="note"
      className="flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 py-1.5 pl-3.5 pr-2"
    >
      <Keyboard className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-xs leading-snug text-text-primary">
        {desktop
          ? "Win, Alt + Tab и Alt + F4 сейчас уйдут в Windows. Включите системный перехват; выйти — удерживать Esc 1 секунду."
          : supported
          ? "Win и Ctrl + W без режима тренажёра уйдут в систему. Нажми «Включить»; выйти — зажать Esc."
          : "Win-сочетания работают только в Google Chrome и Microsoft Edge. Пока нажимай варианты с Alt."}
      </p>
      {supported && (
        <button
          type="button"
          onClick={onEnable}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          Включить
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Скрыть подсказку"
        title="Скрыть (режим можно включить в настройках)"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-hover hover:text-text-primary"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
