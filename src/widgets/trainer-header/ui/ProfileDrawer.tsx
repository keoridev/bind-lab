import { useEffect } from "react";
import {
  Check,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { TOTAL_ALL_LEVELS } from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { AuthSection } from "@/features/auth";
import {
  cn,
  THEME_PRESETS,
  useAppearance,
  type FontPreset,
  type RadiusPreset,
} from "@/shared/lib";

interface ProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  onToggleFullscreen?: () => void;
  /** На широких экранах встраивается в сетку справа, сжимая контент вместо перекрытия. */
  docked?: boolean;
}

export function ProfileDrawer({
  open,
  onClose,
  onToggleFullscreen,
  docked = false,
}: ProfileDrawerProps) {
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const maxCombo = useSessionStore((s) => s.maxCombo);
  const typingStats = useSessionStore((s) => s.typingStats);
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
    <aside className="relative z-10 flex h-full w-[332px] max-w-[92vw] flex-col border-l border-border-subtle bg-bg-card text-text-primary shadow-card lg:shadow-none">
      {/* Шапка */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-border-subtle px-4">
        <span className="text-sm font-semibold tracking-tight">
          Профиль и настройки
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть профиль"
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Контент */}
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
          {/* 1. Аккаунт / Supabase Auth */}
          <AuthSection />

          {/* 2. Краткая статистика */}
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Прогресс
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-2">
                <div className="text-[10.5px] text-text-muted">Уровни</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-text-primary tabular-nums">
                  {completedLevelIds.length}/{TOTAL_ALL_LEVELS}
                </div>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-2">
                <div className="text-[10.5px] text-text-muted">Макс. комбо</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-success tabular-nums">
                  x{maxCombo}
                </div>
              </div>
              <div className="rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-2">
                <div className="text-[10.5px] text-text-muted">Рекорд</div>
                <div className="mt-0.5 font-mono text-sm font-bold text-text-primary tabular-nums">
                  {typingStats.bestCpm}
                  <span className="ml-0.5 text-[10px] font-normal text-text-muted">
                    зн/м
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Оформление: 10 тем + скругление + шрифт */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Тема оформления
              </span>
              <span className="font-mono text-[10px] text-text-faint">
                {THEME_PRESETS.length} тем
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
                      "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors",
                      active
                        ? "border-text-primary bg-surface-hover font-semibold text-text-primary"
                        : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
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
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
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
                        "cursor-pointer rounded-md border py-1 font-mono text-[11px] font-medium transition-colors",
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
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Шрифт
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      { id: "sans", label: "Inter" },
                      { id: "mono", label: "Mono" },
                    ] as const
                  ).map((item: { id: FontPreset; label: string }) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFont(item.id)}
                      className={cn(
                        "cursor-pointer rounded-md border py-1 text-[11px] font-medium transition-colors",
                        item.id === "mono" && "font-mono",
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

          {/* 4. Настройки тренажёра */}
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Тренажёр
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
                    "rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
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
                  Режим экзамена (без подсказок)
                </span>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
                    examMode
                      ? "bg-accent/15 text-accent-soft"
                      : "bg-bg-card text-text-muted"
                  )}
                >
                  {examMode ? "Вкл" : "Выкл"}
                </span>
              </button>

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
                    "rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
                    mascotEnabled
                      ? "bg-success/15 text-success"
                      : "bg-bg-card text-text-muted"
                  )}
                >
                  {mascotEnabled ? "Вкл" : "Выкл"}
                </span>
              </button>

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
                      "rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold",
                      isFullscreenLocked
                        ? "bg-success/15 text-success"
                        : "bg-bg-card text-text-muted"
                    )}
                  >
                    {isFullscreenLocked ? "Вкл" : "Выкл"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 5. Сброс прогресса */}
          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={() => {
                resetAllProgress();
                onClose();
              }}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:border-error/40 hover:bg-error/10 hover:text-error"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Сбросить весь прогресс
            </button>
          </div>
        </div>
    </aside>
  );

  if (docked) {
    return (
      <>
        {/* На десктопе — встроенная правая панель без перекрытия симулятора */}
        <div data-timer-ignore className="hidden lg:flex lg:shrink-0">
          {panel}
        </div>
        {/* На узких экранах — выдвижная панель */}
        <div
          data-timer-ignore
          className="fixed inset-0 z-50 flex justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Профиль и настройки"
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
      aria-label="Профиль и настройки"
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
