import { useEffect, useRef } from "react";
import { Eye, XCircle } from "lucide-react";

interface ErrorModalProps {
  failures: string[];
  /** Есть ли картинка «как должно выглядеть» — тогда предлагаем на неё посмотреть */
  canShowTarget: boolean;
  onShowTarget: () => void;
  onClose: () => void;
}

/** Модалка «Пока не получилось»: ошибка видна сразу, а не где-то внизу страницы. */
export function ErrorModal({ failures, canShowTarget, onShowTarget, onClose }: ErrorModalProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const [main, ...rest] = failures;

  return (
    <div
      data-timer-ignore
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="fc-error-title"
        aria-describedby="fc-error-main"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-error/40 bg-bg-card shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-error/20 bg-error/[0.08] px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-error/15">
            <XCircle className="h-6 w-6 text-error" />
          </span>
          <div>
            <h2 id="fc-error-title" className="text-base font-bold text-text-primary">
              Пока не получилось
            </h2>
            <p className="text-[12px] text-text-secondary">Вот что ещё не так — по порядку:</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 px-5 py-4">
          <p
            id="fc-error-main"
            className="rounded-lg border border-error/30 bg-error/[0.05] px-3 py-2.5 text-[14px] leading-snug font-medium text-text-primary"
          >
            <span className="mr-1.5 font-bold text-error">1.</span>
            {main}
          </p>
          {rest.length > 0 && (
            <ol className="flex flex-col gap-1.5 text-[13px] leading-snug text-text-secondary" start={2}>
              {rest.slice(0, 2).map((f, i) => (
                <li key={f}>
                  <span className="mr-1.5 font-semibold text-text-muted">{i + 2}.</span>
                  {f}
                </li>
              ))}
            </ol>
          )}
          <p className="text-[12px] text-text-muted">Начни с первого пункта — часто остальные исчезают сами.</p>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-border-subtle px-5 py-3">
          {canShowTarget && (
            <button
              type="button"
              onClick={onShowTarget}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-medium text-text-primary hover:border-border-strong"
            >
              <Eye className="h-3.5 w-3.5" />
              Как должно выглядеть
            </button>
          )}
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
          >
            Понятно, исправлю
          </button>
        </div>
      </div>
    </div>
  );
}
