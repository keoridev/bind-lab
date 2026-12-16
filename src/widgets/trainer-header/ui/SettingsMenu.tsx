import { useCallback, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Compass,
  Moon,
  RotateCcw,
  Settings,
  Sun,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { cn, useTheme } from "@/shared/lib";
import { useDismiss } from "../lib/useDismiss";

interface SettingsMenuProps {
  onToggleFullscreen?: () => void;
}

function MenuItem({
  icon,
  label,
  hint,
  onClick,
  danger,
  pressed,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  onClick: () => void;
  danger?: boolean;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-surface-hover",
        danger ? "text-error" : "text-text-primary"
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="flex-1">
        {label}
        {hint && (
          <span className="block text-[11px] font-normal text-text-muted">
            {hint}
          </span>
        )}
      </span>
    </button>
  );
}

/** Редко нужные настройки: тема, экзамен, режим тренажёра, сброс. */
export function SettingsMenu({ onToggleFullscreen }: SettingsMenuProps) {
  const examMode = useSessionStore((s) => s.examMode);
  const isFullscreenLocked = useSessionStore((s) => s.isFullscreenLocked);
  const toggleExamMode = useSessionStore((s) => s.toggleExamMode);
  const resetAllProgress = useSessionStore((s) => s.resetAllProgress);
  const trackId = useSessionStore((s) => s.trackId);
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setConfirmReset(false);
  }, []);
  useDismiss(open, ref, close);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Настройки"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Настройки"
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors",
          open
            ? "border-accent/50 bg-accent/15 text-accent-faint"
            : "border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong"
        )}
      >
        <Settings className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-9 z-30 w-64 rounded-xl border border-border-subtle bg-bg-card p-1.5 shadow-card"
        >
          <MenuItem
            icon={<Compass className="h-4 w-4 text-accent-soft" />}
            label="Выбрать путь"
            hint={trackId ? "Сменить сценарий обучения" : "Подобрать модули под ваш уровень"}
            onClick={() => {
              close();
              navigate(ROUTES.HOME);
            }}
          />
          <MenuItem
            icon={
              theme === "dark" ? (
                <Sun className="h-4 w-4 text-warning" />
              ) : (
                <Moon className="h-4 w-4 text-accent-soft" />
              )
            }
            label={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
            onClick={toggleTheme}
          />
          <MenuItem
            icon={
              examMode ? (
                <Eye className="h-4 w-4 text-accent-soft" />
              ) : (
                <EyeOff className="h-4 w-4" />
              )
            }
            label={examMode ? "Показать подсказки" : "Режим экзамена"}
            hint={examMode ? "Сейчас клавиши скрыты" : "Скрывает подсказки по клавишам"}
            pressed={examMode}
            onClick={toggleExamMode}
          />
          {onToggleFullscreen && (
            <MenuItem
              icon={
                isFullscreenLocked ? (
                  <Minimize2 className="h-4 w-4 text-success" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )
              }
              label={isFullscreenLocked ? "Выйти из режима тренажёра" : "Режим тренажёра"}
              hint="Полный экран: Win, Ctrl + W и Alt + Tab работают здесь"
              pressed={isFullscreenLocked}
              onClick={() => {
                onToggleFullscreen();
                close();
              }}
            />
          )}
          <div className="my-1 h-px bg-border-subtle" />
          {confirmReset ? (
            <MenuItem
              icon={<RotateCcw className="h-4 w-4" />}
              label="Точно сбросить весь прогресс?"
              hint="Нажмите ещё раз, чтобы подтвердить"
              danger
              onClick={() => {
                resetAllProgress();
                close();
              }}
            />
          ) : (
            <MenuItem
              icon={<RotateCcw className="h-4 w-4" />}
              label="Сбросить прогресс"
              danger
              onClick={() => setConfirmReset(true)}
            />
          )}
        </div>
      )}
    </div>
  );
}
