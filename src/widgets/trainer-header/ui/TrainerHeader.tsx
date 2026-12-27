import { useMemo, useState } from "react";
import {
  BookHeart,
  Code2,
  FileText,
  Flame,
  Gamepad2,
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
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  TOPIC_META,
  LAB_TOPICS,
  COURSE_TOPICS,
  isLabTopic,
} from "@/entities/level";
import { computeStreakStats, useSessionStore } from "@/entities/session";
import { useAuthStore } from "@/features/auth";
import { LeaderboardDialog } from "@/features/leaderboard";
import { ROUTES } from "@/shared/config";
import { activeProfile, cn, useKidsMode } from "@/shared/lib";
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
  const isAlbumPage = location.pathname === ROUTES.ALBUM;
  const onOtherPage = isProfilePage || isGamesPage || isAlbumPage;
  const homeOpen = useSessionStore((s) => s.homeOpen);
  const openHome = useSessionStore((s) => s.openHome);
  /** Открыт урок: только тогда подсвечиваем раздел в меню. */
  const inLesson = !onOtherPage && !homeOpen;

  const { kidsMode, toggleKidsMode } = useKidsMode();
  const activeTopic = useSessionStore((s) => s.activeTopic);
  const isLabActive =
    !kidsMode && inLesson && isLabTopic(activeTopic);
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

  const profileName = activeProfile()?.name;
  const userInitial = (profileName ?? user?.email)?.[0]?.toUpperCase() ?? null;

  return (
    <>
      <header
        data-timer-ignore
        className="bl-header sticky top-0 z-30 flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-b border-border-subtle bg-bg-card px-3 max-[1199px]:pt-2 sm:px-4 min-[1200px]:h-14 min-[1200px]:flex-nowrap"
      >
        {/* Левая часть: бренд + модули */}
        <div className="contents min-w-0 items-center gap-3 min-[1200px]:flex">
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
            onClick={() => {
              openHome();
              navigate(ROUTES.HOME);
            }}
            title="На главную"
            className="flex shrink-0 cursor-pointer items-center gap-2 pr-1 max-[1199px]:mr-auto"
          >
            <span className="text-xl font-extrabold tracking-tight text-text-primary">
              BindLab
            </span>
          </button>

          <div
            aria-hidden="true"
            className="hidden h-4 w-px shrink-0 bg-border-subtle min-[1200px]:block"
          />

          <nav
            aria-label="Модули тренажёра"
            className="order-last grid w-full grid-cols-3 gap-1 py-2 md:flex md:justify-between min-[1200px]:order-none min-[1200px]:w-auto min-[1200px]:justify-start min-[1200px]:gap-0.5 min-[1200px]:py-0"
          >
            {COURSE_TOPICS.map((topicKey) => {
              const Icon = TOPIC_ICONS[topicKey] ?? FileText;
              const isActive =
                inLesson && topicKey === activeTopic;
              return (
                <button
                  key={topicKey}
                  type="button"
                  onClick={() => {
                    switchTopic(topicKey);
                    if (onOtherPage) navigate(ROUTES.HOME);
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg text-[13px] font-bold sm:gap-1.5 sm:px-1.5 sm:text-sm transition-colors min-[1400px]:px-2.5",
                    isActive
                      ? "bg-surface-hover text-text-primary"
                      : "text-text-secondary hover:bg-bg-elevated hover:text-text-primary",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 sm:h-4.5 sm:w-4.5",
                      isActive ? "text-text-primary" : "text-text-muted",
                    )}
                  />
                  <span>{TOPIC_META[topicKey].title}</span>
                </button>
              );
            })}

            {!kidsMode && (
              <>
                <div
                  aria-hidden="true"
                  className="mx-1 my-2 hidden w-px shrink-0 bg-border-subtle min-[1200px]:block"
                />

                <button
                  type="button"
                  onClick={() => {
                    switchTopic(LAB_TOPICS[0]);
                    if (onOtherPage) navigate(ROUTES.HOME);
                  }}
                  aria-current={isLabActive ? "page" : undefined}
                  title="Почини код и печать кода"
                  className={cn(
                    "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg text-[13px] font-bold sm:gap-1.5 sm:px-1.5 sm:text-sm transition-colors min-[1400px]:px-2.5",
                    isLabActive
                      ? "bg-surface-hover text-text-primary"
                      : "text-text-secondary hover:bg-bg-elevated hover:text-text-primary",
                  )}
                >
                  <Code2
                    className={cn(
                      "h-4 w-4 shrink-0 sm:h-4.5 sm:w-4.5",
                      isLabActive
                        ? "text-text-primary"
                        : "text-text-muted",
                    )}
                  />
                  <span>Код</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() =>
                navigate(isGamesPage && !location.search ? ROUTES.HOME : ROUTES.GAMES)
              }
              aria-current={isGamesPage ? "page" : undefined}
              title="Игры: одному или всем классом"
              className={cn(
                "inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg text-[13px] font-bold sm:gap-1.5 sm:px-1.5 sm:text-sm transition-colors min-[1400px]:px-2.5",
                isGamesPage
                  ? "bg-surface-hover text-text-primary"
                  : "text-text-secondary hover:bg-bg-elevated hover:text-text-primary",
              )}
            >
              <Gamepad2
                className={cn(
                  "h-4 w-4 shrink-0 sm:h-4.5 sm:w-4.5",
                  isGamesPage ? "text-text-primary" : "text-text-muted",
                )}
              />
              <span>Игры</span>
            </button>
          </nav>
        </div>

        {/* Правая часть: стрик, таймер, комбо | Настройки (темы/звук) + Профиль (/profile) */}
        <div className="flex shrink-0 items-center gap-1.5">
          {combo > 0 && (
            <div className="kids-stat hidden h-7 items-center rounded-md px-2 text-xs font-semibold tabular-nums text-success min-[1400px]:inline-flex">
              Без ошибок: {combo}
            </div>
          )}

          {streak.currentStreak > 0 && (
            <button
              type="button"
              onClick={() => navigate(ROUTES.PROFILE)}
              title="Сколько дней подряд ты занимаешься"
              className="kids-stat hidden h-7 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-semibold tabular-nums text-warning transition-colors hover:bg-surface-hover min-[1400px]:inline-flex"
            >
              <Flame className="h-3.5 w-3.5" />
              Дней подряд: {streak.currentStreak}
            </button>
          )}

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
              "hidden h-7 items-center gap-1.5 rounded-md px-2 tabular-nums text-xs transition-colors sm:inline-flex",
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
            onClick={() => navigate(ROUTES.ALBUM)}
            aria-current={isAlbumPage ? "page" : undefined}
            title="Книга наклеек и раскраски"
            aria-label="Книга наклеек"
            className={cn(
              "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-accent-soft transition-colors hover:bg-accent/12",
              isAlbumPage && "bg-accent/12",
            )}
          >
            <BookHeart className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            title="Рейтинг"
            aria-label="Рейтинг"
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-warning transition-colors hover:bg-warning/12"
          >
            <Trophy className="h-4 w-4" />
          </button>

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
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-accent tabular-nums text-[11px] font-bold text-white">
                {userInitial}
              </span>
            ) : (
              <User className="h-3.5 w-3.5 text-text-secondary" />
            )}
            <span className="hidden max-w-28 truncate min-[1400px]:inline">{profileName ?? "Профиль"}</span>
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
