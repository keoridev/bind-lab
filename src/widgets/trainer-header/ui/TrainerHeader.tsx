import { useMemo, useState } from "react";
import {
  FileText,
  FlaskConical,
  Flame,
  Gamepad2,
  Globe,
  LayoutGrid,
  Mouse,
  PanelLeft,
  Pause,
  Settings,
  Smile,
  Timer,
  Touchpad,
  Trophy,
  Type,
  User,
  Zap,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  TOPIC_COLOR_CLASSES,
  TOPIC_META,
  LAB_TOPICS,
  TOPIC_ORDER,
  isLabTopic,
} from "@/entities/level";
import { computeStreakStats, useSessionStore } from "@/entities/session";
import { useAuthStore } from "@/features/auth";
import { LeaderboardDialog } from "@/features/leaderboard";
import { ROUTES } from "@/shared/config";
import { cn, useKidsMode } from "@/shared/lib";
import { SettingsDrawer } from "./SettingsDrawer";

interface TrainerHeaderProps {
  onToggleFullscreen?: () => void;
  onOpenLevels?: () => void;
  settingsOpen?: boolean;
  onToggleSettings?: () => void;
}

function formatTimeMs(ms: number): string {
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

const TOPIC_ICONS: Partial<Record<string, typeof FileText>> = {
  typing: Type,
  notepad: FileText,
  windows: LayoutGrid,
  browser: Globe,
  mouse: Mouse,
  touchpad: Touchpad,
};

export function TrainerHeader({
  onToggleFullscreen,
  onOpenLevels,
  settingsOpen: controlledSettingsOpen,
  onToggleSettings,
}: TrainerHeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isProfilePage = location.pathname === ROUTES.PROFILE;
  const isGamesPage = location.pathname === ROUTES.GAMES;

  const { kidsMode, toggleKidsMode } = useKidsMode();
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const isLabActive =
    !kidsMode && !isProfilePage && !isGamesPage && isLabTopic(activeTopic);
  const topicElapsedMs = useSessionStore((s) => s.topicElapsedMs[activeTopic] ?? 0);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const timerRunning = useSessionStore((s) => s.timerRunning);
  const combo = useSessionStore((s) => s.combo);
  const activityDates = useSessionStore((s) => s.activityDates);

  const switchTopic = useSessionStore((s) => s.switchTopic);
  const stopTimer = useSessionStore((s) => s.stopTimer);
  const user = useAuthStore((s) => s.user);

  const streak = useMemo(
    () => computeStreakStats(activityDates),
    [activityDates],
  );

  const [internalSettingsOpen, setInternalSettingsOpen] = useState(false);
  const isControlled = typeof onToggleSettings === "function";
  const settingsOpen = isControlled
    ? Boolean(controlledSettingsOpen)
    : internalSettingsOpen;

  const userInitial = user?.email?.[0]?.toUpperCase() ?? null;

  return (
    <>
      <header
        data-timer-ignore
        className="sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border-subtle bg-bg-card px-3 sm:px-4"
      >
        {/* Левая часть: бренд + модули */}
        <div className="flex min-w-0 items-center gap-3 overflow-x-auto">
          {onOpenLevels && (
            <button
              type="button"
              onClick={onOpenLevels}
              aria-label="Открыть список уровней"
              title="Список уровней"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary lg:hidden"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate(ROUTES.HOME)}
            className="flex shrink-0 cursor-pointer items-center gap-2 pr-1"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border-strong border-b-2 bg-bg-elevated font-mono text-xs font-bold text-text-primary"
            >
              B
            </span>
            <span className="text-sm font-bold tracking-tight text-text-primary">
              BindLab
            </span>
          </button>

          <div
            aria-hidden="true"
            className="hidden h-4 w-px shrink-0 bg-border-subtle sm:block"
          />

          <nav
            aria-label="Модули тренажёра"
            className="flex h-12 items-stretch gap-1"
          >
            {TOPIC_ORDER.map((topicKey) => {
              const Icon = TOPIC_ICONS[topicKey] ?? FileText;
              const isActive =
                !isProfilePage && !isGamesPage && topicKey === activeTopic;
              const colors = TOPIC_COLOR_CLASSES[topicKey];

              return (
                <button
                  key={topicKey}
                  type="button"
                  onClick={() => {
                    switchTopic(topicKey);
                    if (isProfilePage || isGamesPage) navigate(ROUTES.HOME);
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-1 text-[13px] font-medium xl:px-1.5 min-[1400px]:px-2.5 transition-colors",
                    isActive
                      ? "font-semibold text-text-primary"
                      : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  <Icon
                    className={cn(
                      "hidden h-3.5 w-3.5 min-[1400px]:block",
                      isActive ? colors.text : "text-text-muted",
                    )}
                  />
                  <span>{TOPIC_META[topicKey].title}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-x-1.5 bottom-0 h-[2px] rounded-t-full",
                        colors.dot,
                      )}
                    />
                  )}
                </button>
              );
            })}

            {!kidsMode && (
              <>
                <div
                  aria-hidden="true"
                  className="mx-1 my-3.5 w-px shrink-0 bg-border-subtle"
                />

                <button
                  type="button"
                  onClick={() => {
                    switchTopic(LAB_TOPICS[0]);
                    if (isProfilePage || isGamesPage) navigate(ROUTES.HOME);
                  }}
                  aria-current={isLabActive ? "page" : undefined}
                  title="Экспериментальный раздел"
                  className={cn(
                    "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-1 text-[13px] font-medium xl:px-1.5 min-[1400px]:px-2.5 transition-colors",
                    isLabActive
                      ? "font-semibold text-text-primary"
                      : "text-text-secondary hover:text-text-primary",
                  )}
                >
                  <FlaskConical
                    className={cn(
                      "hidden h-3.5 w-3.5 min-[1400px]:block",
                      isLabActive
                        ? "text-topic-fixcode-ink"
                        : "text-text-muted",
                    )}
                  />
                  <span>Тест</span>
                  <span className="hidden rounded-full border border-border-subtle bg-bg-elevated px-1.5 py-px font-mono min-[1400px]:inline text-[9px] font-semibold uppercase leading-none tracking-wider text-text-muted">
                    beta
                  </span>
                  {isLabActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-t-full bg-topic-fixcode"
                    />
                  )}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                navigate(isGamesPage ? ROUTES.HOME : ROUTES.GAMES)
              }
              aria-current={isGamesPage ? "page" : undefined}
              title="Дуэль слов: играй с другом по коду или с ботом"
              className={cn(
                "relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 px-1 text-[13px] font-medium xl:px-1.5 min-[1400px]:px-2.5 transition-colors",
                isGamesPage
                  ? "font-semibold text-text-primary"
                  : "text-text-secondary hover:text-text-primary",
              )}
            >
              <Gamepad2
                className={cn(
                  "hidden h-3.5 w-3.5 min-[1400px]:block",
                  isGamesPage ? "text-accent-soft" : "text-text-muted",
                )}
              />
              <span>Игры</span>
              {isGamesPage && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-1.5 bottom-0 h-[2px] rounded-t-full bg-accent"
                />
              )}
            </button>
          </nav>
        </div>

        {/* Правая часть: стрик, таймер, комбо | Настройки (темы/звук) + Профиль (/profile) */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate(ROUTES.PROFILE)}
            title="Серия дней подряд — открыть профиль"
            className={cn(
              "kids-stat hidden h-7 cursor-pointer items-center gap-1 rounded-md px-2 font-mono text-xs font-semibold tabular-nums transition-colors sm:inline-flex",
              streak.currentStreak > 0
                ? "bg-warning/12 text-warning hover:bg-warning/20"
                : "text-text-muted hover:bg-surface-hover hover:text-text-primary",
            )}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>{streak.currentStreak}</span>
          </button>

          <button
            type="button"
            onClick={timerRunning ? stopTimer : undefined}
            disabled={!timerRunning}
            title={
              timerRunning
                ? `Время во вкладке «${TOPIC_META[activeTopic].title}». Нажми, чтобы поставить на паузу`
                : `Время во вкладке «${TOPIC_META[activeTopic].title}». Пойдёт, когда продолжишь задание`
            }
            aria-label={timerRunning ? "Пауза таймера" : "Таймер на паузе"}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-md px-2 font-mono text-xs transition-colors",
              timerRunning
                ? "cursor-pointer text-text-primary hover:bg-surface-hover"
                : "cursor-default text-text-secondary",
            )}
          >
            {timerRunning ? (
              <Pause className="h-3.5 w-3.5 text-success" />
            ) : (
              <Timer className="h-3.5 w-3.5 text-text-muted" />
            )}
            <span className="font-semibold tabular-nums">
              {formatTimeMs(topicElapsedMs)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            title="Лидерборд"
            aria-label="Лидерборд"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-warning transition-colors hover:bg-warning/12"
          >
            <Trophy className="h-4 w-4" />
          </button>

          <div
            title="Текущая серия без ошибок"
            className={cn(
              "kids-stat hidden h-7 items-center gap-1 rounded-md px-2 font-mono text-xs font-semibold tabular-nums md:inline-flex",
              combo > 0 ? "bg-success/12 text-success" : "text-text-muted",
            )}
          >
            <Zap className="h-3.5 w-3.5" />
            <span>x{combo}</span>
          </div>

          <div
            aria-hidden="true"
            className="mx-0.5 h-4 w-px bg-border-subtle"
          />

          <button
            type="button"
            onClick={toggleKidsMode}
            role="switch"
            aria-checked={kidsMode}
            title={
              kidsMode ? "Выключить детский режим" : "Включить детский режим"
            }
            aria-label="Детский режим"
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-semibold transition-colors",
              kidsMode
                ? "border-warning/50 bg-warning/15 text-warning"
                : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary",
            )}
          >
            <Smile className="h-3.5 w-3.5" />
            <span className="hidden min-[1400px]:inline">Дети</span>
          </button>

          {/* Отдельная кнопка Настроек (темы, скругления, шрифт, звук) */}
          <button
            type="button"
            onClick={() =>
              isControlled
                ? onToggleSettings()
                : setInternalSettingsOpen((v) => !v)
            }
            title="Настройки тренажёра (темы, шрифт, звук)"
            aria-label="Настройки тренажёра"
            aria-expanded={settingsOpen}
            className={cn(
              "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors",
              settingsOpen
                ? "border-border-strong bg-surface-hover text-text-primary"
                : "border-border-subtle bg-bg-elevated text-text-secondary hover:border-border-strong hover:text-text-primary",
            )}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          {/* Отдельная кнопка Профиля (ведёт на /profile) */}
          <button
            type="button"
            onClick={() =>
              navigate(isProfilePage ? ROUTES.HOME : ROUTES.PROFILE)
            }
            aria-current={isProfilePage ? "page" : undefined}
            aria-label="Профиль ученика"
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors",
              isProfilePage
                ? "border-text-primary bg-surface-hover text-text-primary"
                : "border-border-subtle bg-bg-elevated text-text-primary hover:border-border-strong hover:bg-surface-hover",
            )}
          >
            {userInitial ? (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent font-mono text-[11px] font-bold text-white">
                {userInitial}
              </span>
            ) : (
              <User className="h-3.5 w-3.5 text-text-secondary" />
            )}
            <span className="hidden min-[1400px]:inline">Профиль</span>
          </button>
        </div>
      </header>

      {!isControlled && (
        <SettingsDrawer
          open={settingsOpen}
          onClose={() => setInternalSettingsOpen(false)}
          onToggleFullscreen={onToggleFullscreen}
        />
      )}

      {leaderboardOpen && (
        <LeaderboardDialog initialTopic={activeTopic} onClose={() => setLeaderboardOpen(false)} />
      )}
    </>
  );
}
