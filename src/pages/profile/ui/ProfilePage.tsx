import { type ReactNode, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  COURSE_TOPICS,
  countMainCompleted,
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOTAL_ALL_LEVELS,
} from "@/entities/level";
import { computeStreakStats, useSessionStore } from "@/entities/session";
import { AdminLink, AuthSection } from "@/features/auth";
import { WhoButton } from "@/features/profiles";
import { StickerRow } from "@/features/stickers";
import { ROUTES } from "@/shared/config";
import { activeProfile, isNewYearSeason } from "@/shared/lib";
import { TrainerHeader } from "@/widgets/trainer-header";
import {
  DayMark,
  Fire,
  KeyPortrait,
  TopicDrawing,
  Underline,
} from "./drawings";

const rules = new Intl.PluralRules("ru");
/** Слово к числу: 1 день, 2 дня, 5 дней. */
const word = (n: number, one: string, few: string, many: string) =>
  ({ one, few })[rules.select(n) as string] ?? many;
const days = (n: number) => word(n, "день", "дня", "дней");

const asDate = (key: string) => new Date(`${key}T00:00:00`);
const weekday = (key: string) =>
  asDate(key).toLocaleDateString("ru", { weekday: "short" });
const dayTitle = (key: string) =>
  asDate(key).toLocaleDateString("ru", { day: "numeric", month: "long" });

function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 className="hand inline-block text-2xl font-extrabold sm:text-3xl">
      {children}
      <Underline className="w-full" />
    </h2>
  );
}

function Big({ children }: { children: ReactNode }) {
  return (
    <strong className="hand text-3xl font-extrabold tabular-nums text-accent-soft">
      {children}
    </strong>
  );
}

/** Страница ученика: портрет, рисунки, которые закрашиваются уроками, дни занятий и рекорды. */
export function ProfilePage() {
  const navigate = useNavigate();
  const me = activeProfile();
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const activityDates = useSessionStore((s) => s.activityDates);
  const maxCombo = useSessionStore((s) => s.maxCombo);
  const typingStats = useSessionStore((s) => s.typingStats);
  const speedTestRecords = useSessionStore((s) => s.speedTestRecords);
  const switchTopic = useSessionStore((s) => s.switchTopic);

  const streak = useMemo(
    () => computeStreakStats(activityDates),
    [activityDates],
  );
  const done = useMemo(() => new Set(completedLevelIds), [completedLevelIds]);
  const lessons = countMainCompleted(completedLevelIds);

  const bestCpm = Object.values(speedTestRecords).reduce(
    (max, r) => Math.max(max, r.cpm),
    typingStats.bestCpm,
  );
  const typed = typingStats.totalChars + typingStats.totalErrors;
  const accuracy =
    typed > 0 ? Math.round((typingStats.totalChars / typed) * 100) : null;
  const hasRecords =
    bestCpm > 0 ||
    accuracy !== null ||
    maxCombo > 0 ||
    streak.totalActiveDays > 0;

  const lit = streak.currentStreak > 0;
  const fireHint = streak.practicedToday
    ? "Сегодня уже засчитано"
    : lit
      ? "Пройди урок, чтобы огонь не погас"
      : "Он загорится после первого урока за день";

  return (
    <div className="flex min-h-screen flex-col bg-bg-primary text-text-primary">
      <TrainerHeader />

      <main className="flex-1">
        <div className="profile-hero bg-[var(--hero)] text-white">
          <div className="mx-auto flex w-full max-w-[1040px] flex-wrap items-center gap-x-8 gap-y-5 px-4 pt-6 pb-3 sm:px-6">
            <KeyPortrait
              letter={(me?.name[0] ?? "Я").toUpperCase()}
              hat={isNewYearSeason()}
              className="w-28 shrink-0 -rotate-3 sm:w-40"
            />
            <div className="min-w-0 flex-1 basis-40">
              <h1 className="hand text-3xl font-extrabold leading-tight break-words sm:text-6xl">
                {me?.name ?? "Моя страница"}
              </h1>
              <p className="mt-1 text-lg">
                {me?.className && `${me.className}. `}
                {lessons === 0
                  ? "Пока ни одного урока. Самое время начать!"
                  : `${word(lessons, "Пройден", "Пройдено", "Пройдено")} ${lessons} ${word(lessons, "урок", "урока", "уроков")} из ${TOTAL_ALL_LEVELS}`}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Fire lit={lit} className="w-16 shrink-0 sm:w-20" />
              <div className="max-w-64">
                <div className="hand text-3xl font-extrabold leading-tight">
                  {lit
                    ? `${streak.currentStreak} ${days(streak.currentStreak)} подряд`
                    : "Зажги огонь"}
                </div>
                <div className="text-base">{fireHint}</div>
              </div>
            </div>
          </div>
        </div>
        <svg
          viewBox="0 0 1200 26"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="-mt-px block h-5 w-full sm:h-6"
        >
          <path
            d="M0 0H1200V12 C1130 24 1060 6 980 14 C890 23 820 9 730 15 C640 22 560 7 470 14 C380 21 300 8 210 16 C130 22 60 9 0 17Z"
            fill="var(--hero)"
          />
        </svg>

        <div className="mx-auto w-full max-w-[1040px] px-4 pt-6 pb-14 sm:px-6">
          <section>
            <Heading>Раскрась рисунки</Heading>
            <p className="mt-2 text-lg text-text-secondary">
              Каждый урок закрашивает ещё кусочек.
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-x-5 gap-y-6 lg:grid-cols-4">
              {COURSE_TOPICS.map((topic) => {
                const levels = LEVELS_BY_TOPIC[topic];
                const count = levels.filter((l) => done.has(l.id)).length;
                return (
                  <li key={topic}>
                    <button
                      type="button"
                      onClick={() => {
                        switchTopic(topic);
                        navigate(ROUTES.HOME);
                      }}
                      className="group w-full cursor-pointer rounded-xl p-2 text-center"
                    >
                      <TopicDrawing
                        topic={topic}
                        part={count / levels.length}
                        className="transition-transform group-hover:-rotate-2 group-hover:scale-[1.03]"
                      />
                      <span className="hand mt-1 block text-2xl font-extrabold">
                        {TOPIC_META[topic].title}
                      </span>
                      <span className="block text-base text-text-secondary">
                        {count === levels.length
                          ? "Готово, всё закрашено!"
                          : `${count} из ${levels.length}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <section>
              <Heading>Дни занятий</Heading>
              <div
                aria-hidden="true"
                className="mt-4 grid max-w-md grid-cols-7 text-center text-base text-text-secondary"
              >
                {streak.last28Days.slice(0, 7).map((day) => (
                  <span key={day.date}>{weekday(day.date)}</span>
                ))}
              </div>
              <ol className="mt-1 grid max-w-md grid-cols-7 gap-1.5">
                {streak.last28Days.map((day, i) => (
                  <li
                    key={day.date}
                    className="relative grid aspect-square place-items-center"
                  >
                    <DayMark
                      index={i}
                      active={day.active}
                      today={day.isToday}
                    />
                    <span
                      aria-hidden="true"
                      className={
                        day.active
                          ? "hand relative text-xl font-extrabold text-[#2b1a00]"
                          : "hand relative text-xl text-text-secondary"
                      }
                    >
                      {asDate(day.date).getDate()}
                    </span>
                    <span className="sr-only">
                      {dayTitle(day.date)}
                      {day.isToday && ", сегодня"}
                      {day.active ? ": занятие было" : ": без занятия"}
                    </span>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <Heading>Мои рекорды</Heading>
              {hasRecords ? (
                <ul className="mt-4 space-y-2 text-lg">
                  {bestCpm > 0 && (
                    <li>
                      Печатаю <Big>{bestCpm}</Big>{" "}
                      {word(bestCpm, "букву", "буквы", "букв")} в минуту
                    </li>
                  )}
                  {accuracy !== null && (
                    <li>
                      Попадаю в нужную клавишу в <Big>{accuracy}%</Big> случаев
                    </li>
                  )}
                  {maxCombo > 0 && (
                    <li>
                      Без ошибок подряд: <Big>{maxCombo}</Big>
                    </li>
                  )}
                  {streak.bestStreak > 0 && (
                    <li>
                      Самая длинная серия: <Big>{streak.bestStreak}</Big>{" "}
                      {days(streak.bestStreak)}
                    </li>
                  )}
                  {streak.totalActiveDays > 0 && (
                    <li>
                      Дней с уроками: <Big>{streak.totalActiveDays}</Big>
                    </li>
                  )}
                </ul>
              ) : (
                <p className="mt-4 text-lg text-text-secondary">
                  Здесь появятся твои рекорды. Первый можно поставить в разделе
                  «Печать».
                </p>
              )}
            </section>
          </div>

          <section className="mt-12">
            <Heading>Мои наклейки</Heading>
            <StickerRow onOpen={() => navigate(ROUTES.ALBUM)} />
          </section>

          <section className="mt-12 max-w-xl">
            <Heading>Где хранится прогресс</Heading>
            <WhoButton />
            <div className="mt-3 space-y-3">
              <AuthSection />
              <AdminLink />
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
