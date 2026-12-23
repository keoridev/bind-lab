import { AdminLink } from "@/features/auth";
import { SystemCaptureToggle } from "@/features/system-keyboard";
import { useEffect } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  Smile,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useSessionStore } from "@/entities/session";
import {
  cn,
  THEME_PRESETS,
  useAppearance,
  isNewYearSeason,
  useFestiveEffects,
  useKidsMode,
  type FontPreset,
  type RadiusPreset,
} from "@/shared/lib";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  onToggleFullscreen?: () => void;
  /** На широких экранах встраивается справа в сетку, не перекрывая тренажёр. */
  docked?: boolean;
}

/** Панель настроек тренажёра: темы, скругление, шрифт, звук, режим экзамена и маскот. */
export function SettingsDrawer({
  open,
  onClose,
  onToggleFullscreen,
  docked = false,
}: SettingsDrawerProps) {
  const { variant, setVariant } = useKidsMode();
  const festive = useFestiveEffects();
  const examMode = useSessionStore((s) => s.examMode);
  const soundEnabled = useSessionStore((s) => s.soundEnabled);
  const mascotEnabled = useSessionStore((s) => s.mascotEnabled);
  const isFullscreenLocked = useSessionStore((s) => s.isFullscreenLocked);

  const toggleExamMode = useSessionStore((s) => s.toggleExamMode);
  const toggleSound = useSessionStore((s) => s.toggleSound);
  const toggleMascot = useSessionStore((s) => s.toggleMascot);
  const resetAllProgress = useSessionStore((s) => s.resetAllProgress);

  const { palette, radius, font, setPalette, setRadius, setFont } =
    useAppearance();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const panel = (
    <aside className="relative z-10 flex h-full w-[328px] max-w-[92vw] flex-col border-l border-border-subtle bg-bg-card text-text-primary shadow-card lg:shadow-none">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle px-4">
        <span className="text-sm font-semibold tracking-tight">
          Настройки тренажёра
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть настройки"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
        {/* 1. Оформление: 10 тем + скругление + шрифт */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-text-muted">
              Тема оформления
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {THEME_PRESETS.map((preset) => {
              const active = palette === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setPalette(preset.id)}
                  className={cn(
                    "flex cursor-pointer items-center justify-between gap-1 rounded-lg border px-2 py-1.5 text-left text-xs transition-colors",
                    active
                      ? "border-text-primary bg-surface-hover font-semibold text-text-primary"
                      : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary"
                  )}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-black/15"
                      style={{ backgroundColor: preset.swatches.bg }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: preset.swatches.accent }}
                      />
                    </span>
                    <span className="truncate">{preset.name}</span>
                  </span>
                  {active && (
                    <Check className="h-3 w-3 shrink-0 text-text-primary" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-text-muted">
                Скругление
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "none", label: "0" },
                    { id: "sm", label: "S" },
                    { id: "md", label: "M" },
                  ] as const
                ).map((item: { id: RadiusPreset; label: string }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRadius(item.id)}
                    className={cn(
                      "cursor-pointer rounded-md border py-1 tabular-nums text-[11px] font-medium transition-colors",
                      radius === item.id
                        ? "border-text-primary bg-surface-hover font-semibold text-text-primary"
                        : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-text-muted">
                Шрифт
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    { id: "sans", label: "Обычный" },
                    { id: "mono", label: "Mono" },
                  ] as const
                ).map((item: { id: FontPreset; label: string }) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFont(item.id)}
                    className={cn(
                      "cursor-pointer rounded-md border py-1 text-[11px] font-medium transition-colors",
                      item.id === "mono" && "tabular-nums",
                      font === item.id
                        ? "border-text-primary bg-surface-hover font-semibold text-text-primary"
                        : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Поведение тренажёра */}
        <div>
          <div className="mb-2 text-[11px] font-semibold text-text-muted">
            Параметры
          </div>
          <div className="flex flex-col divide-y divide-border-subtle rounded-lg border border-border-subtle bg-bg-elevated">
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              onClick={toggleSound}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-xs text-text-primary transition-colors hover:bg-surface-hover"
            >
              <span className="flex items-center gap-2">
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-text-secondary" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-text-muted" />
                )}
                Звук клавиш
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 tabular-nums text-[10.5px] font-semibold",
                  soundEnabled
                    ? "bg-success/15 text-success"
                    : "bg-bg-card text-text-muted"
                )}
              >
                {soundEnabled ? "Вкл" : "Выкл"}
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={examMode}
              onClick={toggleExamMode}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-xs text-text-primary transition-colors hover:bg-surface-hover"
            >
              <span className="flex items-center gap-2">
                {examMode ? (
                  <Eye className="h-3.5 w-3.5 text-text-secondary" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5 text-text-muted" />
                )}
                Скрыть подсказки (экзамен)
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 tabular-nums text-[10.5px] font-semibold",
                  examMode
                    ? "bg-accent/15 text-accent-soft"
                    : "bg-bg-card text-text-muted"
                )}
              >
                {examMode ? "Вкл" : "Выкл"}
              </span>
            </button>

            <div className="flex flex-col gap-1.5 px-3 py-2.5 text-xs text-text-primary">
              <span className="flex items-center gap-2">
                <Smile className="h-3.5 w-3.5 text-text-secondary" />
                Режим для детей
              </span>
              <div
                role="radiogroup"
                aria-label="Режим для детей"
                className="grid grid-cols-3 gap-1"
              >
                {(
                  [
                    { id: "off", label: "Выкл" },
                    { id: "kids", label: "7–9 лет" },
                    { id: "teen", label: "10–12 лет" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={variant === item.id}
                    onClick={() => setVariant(item.id)}
                    className={cn(
                      "cursor-pointer rounded-md border py-1 text-[11px] font-medium transition-colors",
                      variant === item.id
                        ? "border-text-primary bg-surface-hover font-semibold text-text-primary"
                        : "border-border-subtle bg-bg-card text-text-secondary hover:text-text-primary"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={mascotEnabled}
              onClick={toggleMascot}
              className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-xs text-text-primary transition-colors hover:bg-surface-hover"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-text-secondary" />
                Маскот-помощник
              </span>
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 tabular-nums text-[10.5px] font-semibold",
                  mascotEnabled
                    ? "bg-success/15 text-success"
                    : "bg-bg-card text-text-muted"
                )}
              >
                {mascotEnabled ? "Вкл" : "Выкл"}
              </span>
            </button>

            {isNewYearSeason() && (
              <button
                type="button"
                role="switch"
                aria-checked={festive.enabled}
                onClick={festive.toggle}
                className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-xs text-text-primary transition-colors hover:bg-surface-hover"
              >
                <span className="flex items-center gap-2">
                  <Snowflake className="h-3.5 w-3.5 text-text-secondary" />
                  Снег и Санта
                </span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10.5px] font-semibold",
                    festive.enabled
                      ? "bg-success/15 text-success"
                      : "bg-bg-card text-text-muted"
                  )}
                >
                  {festive.enabled ? "Вкл" : "Выкл"}
                </span>
              </button>
            )}

            {onToggleFullscreen && (
              <button
                type="button"
                role="switch"
                aria-checked={isFullscreenLocked}
                onClick={onToggleFullscreen}
                className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-xs text-text-primary transition-colors hover:bg-surface-hover"
              >
                <span className="flex items-center gap-2">
                  {isFullscreenLocked ? (
                    <Minimize2 className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5 text-text-secondary" />
                  )}
                  Полноэкранный режим
                </span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 tabular-nums text-[10.5px] font-semibold",
                    isFullscreenLocked
                      ? "bg-success/15 text-success"
                      : "bg-bg-card text-text-muted"
                  )}
                >
                  {isFullscreenLocked ? "Вкл" : "Выкл"}
                </span>
              </button>
            )}

            {/* Только в настольной версии для Windows */}
            <div className="px-3 py-2">
              <SystemCaptureToggle className="h-8 w-full justify-between" />
            </div>
          </div>
        </div>

        {/* 3. Сброс */}
        <div className="mt-auto flex flex-col gap-2 pt-2">
          <AdminLink className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-medium text-text-primary transition-colors hover:border-border-strong" />
          <button
            type="button"
            onClick={() => {
              resetAllProgress();
              onClose();
            }}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:border-error/40 hover:bg-error/10 hover:text-error"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сбросить прогресс
          </button>
        </div>
      </div>
    </aside>
  );

  if (docked) {
    return (
      <>
        <div data-timer-ignore className="hidden lg:flex lg:shrink-0">
          {panel}
        </div>
        <div
          data-timer-ignore
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Настройки тренажёра"
        >
          <div
            className="fixed inset-0 bg-black/45 transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          {panel}
        </div>
      </>
    );
  }

  return (
    <div
      data-timer-ignore
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Настройки тренажёра"
    >
      <div
        className="fixed inset-0 bg-black/45 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      {panel}
    </div>
  );
}
