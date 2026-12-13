import { Keyboard, Maximize2 } from "lucide-react";
import { isKeyboardLockSupported } from "../model/captureMode";

interface CaptureModeBannerProps {
  onEnable: () => void;
}

/** Просьба включить режим тренажёра, пока Windows и браузер забирают сочетания себе. */
export function CaptureModeBanner({ onEnable }: CaptureModeBannerProps) {
  const supported = isKeyboardLockSupported();
  return (
    <div
      role="note"
      className="flex flex-wrap items-center gap-3 rounded-[14px] border-2 border-warning/50 bg-warning/10 px-4 py-3"
    >
      <Keyboard className="h-6 w-6 shrink-0 text-warning" aria-hidden="true" />
      <div className="min-w-[240px] flex-1 text-sm leading-snug text-text-primary">
        <strong className="block text-base">
          Windows и браузер забирают сочетания себе
        </strong>
        {supported
          ? "Win + E откроет настоящий Проводник, а Ctrl + W закроет эту вкладку. Включи режим тренажёра — экран развернётся, и все клавиши будут работать здесь. Выйти — зажми Esc."
          : "Этот браузер не умеет отдавать системные клавиши сайту. Открой тренажёр в Google Chrome или Microsoft Edge, а пока нажимай варианты с Alt из шагов задания."}
      </div>
      {supported && (
        <button
          type="button"
          onClick={onEnable}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-white shadow-card hover:bg-accent-hover"
        >
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
          Включить режим тренажёра
        </button>
      )}
    </div>
  );
}
