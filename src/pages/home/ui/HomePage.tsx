import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CircleHelp,
  ClipboardCheck,
  Gauge,
  Keyboard,
  Rocket,
  Trophy,
  Users,
  Mouse,
  Type,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOPIC_ORDER,
} from "@/entities/level";
import {
  parseLaunchParams,
  type TypingView,
  trackLevels,
  useSessionStore,
} from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import { Button } from "@/shared/ui";
import { SCENARIOS, type Scenario } from "../model";

const SCENARIO_ICONS = {
  "from-scratch": Mouse,
  "speed-up": Rocket,
  check: Gauge,
} as const;

function scenarioProgress(scenario: Scenario, completed: string[]) {
  const levels = scenario.topics.flatMap((t) => trackLevels(scenario, t));
  return {
    done: levels.filter((l) => completed.includes(l.id)).length,
    total: levels.length,
  };
}

export function HomePage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const launch = useMemo(() => parseLaunchParams(search), [search]);

  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const groupCode = useSessionStore((s) => s.groupCode);
  const studentName = useSessionStore((s) => s.studentName);
  const setGroup = useSessionStore((s) => s.setGroup);
  const setStudentName = useSessionStore((s) => s.setStudentName);
  const setExamMode = useSessionStore((s) => s.setExamMode);
  const switchTopic = useSessionStore((s) => s.switchTopic);
  const trackId = useSessionStore((s) => s.trackId);
  const skipOnboarding = useSessionStore((s) => s.skipOnboarding);
  const setTypingView = useSessionStore((s) => s.setTypingView);
  const startScenario = useSessionStore((s) => s.startScenario);

  const [nameDraft, setNameDraft] = useState(studentName);

  // Ссылка ментора привязывает ученика к группе; с именем и модулем ведёт прямо в тренажёр
  const needsName = launch.group !== null && studentName === "";
  const linkedModule = launch.module;
  useEffect(() => {
    if (launch.group) setGroup(launch.group);
    if (launch.exam) setExamMode(true);
    if (linkedModule && !needsName) {
      skipOnboarding();
      switchTopic(linkedModule);
      navigate(ROUTES.SANDBOX, { replace: true });
    }
  }, [
    launch.group,
    launch.exam,
    linkedModule,
    needsName,
    setGroup,
    setExamMode,
    switchTopic,
    skipOnboarding,
    navigate,
  ]);

  const startLinked = () => {
    // Дальше эффект выше сам откроет модуль из ссылки
    setStudentName(nameDraft);
  };

  const openKeyboard = (view: TypingView) => {
    skipOnboarding();
    setTypingView(view);
    switchTopic("typing");
    navigate(ROUTES.SANDBOX);
  };

  const runScenario = (
    scenario: Scenario,
    options?: Parameters<typeof startScenario>[1]
  ) => {
    startScenario(scenario.topics, { ...options, trackId: scenario.id });
    navigate(ROUTES.SANDBOX);
  };

  const hasProgress = completedLevelIds.length > 0;
  const totalLevels = TOPIC_ORDER.reduce(
    (sum, t) => sum + LEVELS_BY_TOPIC[t].length,
    0
  );

  return (
    <div className="min-h-screen bg-bg-primary px-4 py-8 text-text-primary sm:px-5">
      <div className="mx-auto flex max-w-[960px] flex-col gap-6">
        <header className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/35 bg-accent/15 text-accent">
            <Keyboard className="h-4.5 w-4.5" />
          </div>
          <span className="text-lg font-semibold tracking-tight">BindLab</span>
          {groupCode && (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/15 px-2.5 py-1 font-mono text-xs font-semibold text-accent-pale">
              <Users className="h-3.5 w-3.5" />
              Группа {groupCode}
            </span>
          )}
        </header>

        <section>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            С чего начнём?
          </h1>
          <p className="mt-2 max-w-xl text-sm text-text-secondary">
            {totalLevels} коротких уровней по горячим клавишам и работе за
            компьютером. Выберите сценарий — тренажёр сам подскажет порядок
            модулей.
          </p>
        </section>

        {needsName && (
          <section className="flex flex-col gap-3 rounded-[14px] border border-accent/40 bg-accent/10 p-5">
            <h2 className="text-base font-semibold">
              Группа {launch.group}
              {linkedModule && <> · {TOPIC_META[linkedModule].title}</>}
              {launch.exam && <> · экзамен</>}
            </h2>
            <p className="text-sm text-text-secondary">
              Введите имя или ник — ментор увидит ваш прогресс в таблице группы.
            </p>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (nameDraft.trim()) startLinked();
              }}
            >
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                maxLength={40}
                placeholder="Например, Аня П."
                aria-label="Имя или ник"
                className="h-10 min-w-[220px] flex-1 rounded-xl border border-border-subtle bg-bg-primary px-3 text-sm outline-none focus:border-accent"
              />
              <Button
                type="submit"
                variant="primary"
                disabled={!nameDraft.trim()}
                startContent={<ArrowRight className="h-4 w-4" />}
              >
                Начать
              </Button>
            </form>
          </section>
        )}

        <section className="grid gap-3 md:grid-cols-3">
          {SCENARIOS.map((scenario) => {
            const Icon = SCENARIO_ICONS[scenario.id];
            const { done, total } = scenarioProgress(scenario, completedLevelIds);
            return (
              <article
                key={scenario.id}
                className={cn(
                  "flex flex-col gap-3 rounded-[14px] border bg-bg-card p-5 shadow-card",
                  trackId === scenario.id
                    ? "border-accent/60"
                    : "border-border-subtle"
                )}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/15 text-accent">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    {scenario.title}
                    {trackId === scenario.id && (
                      <span className="rounded border border-accent/40 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent-pale">
                        Ваш путь
                      </span>
                    )}
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">
                    {scenario.audience}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {scenario.id === "check"
                    ? ["Скорость", "Экзамен"].map((label) => (
                        <span
                          key={label}
                          className="rounded border border-border-subtle bg-bg-primary px-2 py-0.5 text-xs text-text-secondary"
                        >
                          {label}
                        </span>
                      ))
                    : scenario.topics.map((t, i) => (
                        <span
                          key={t}
                          className="rounded border border-border-subtle bg-bg-primary px-2 py-0.5 text-xs text-text-secondary"
                        >
                          {i + 1}.{" "}
                          {scenario.id === "from-scratch" && t === "notepad"
                            ? "Простые комбинации"
                            : TOPIC_META[t].title}
                        </span>
                      ))}
                </div>
                {scenario.id !== "check" && (
                  <div className="font-mono text-xs text-text-muted">
                    Пройдено {done}/{total}
                  </div>
                )}
                <div className="mt-auto flex flex-col gap-2">
                  {scenario.id === "check" ? (
                    <>
                      <Button
                        variant="primary"
                        onClick={() =>
                          runScenario(scenario, {
                            exam: false,
                            typingMode: "speed-test",
                          })
                        }
                        startContent={<Gauge className="h-4 w-4" />}
                      >
                        Тест скорости
                      </Button>
                      <Button
                        onClick={() =>
                          runScenario(
                            { ...scenario, topics: TOPIC_ORDER },
                            { exam: true }
                          )
                        }
                        startContent={<ClipboardCheck className="h-4 w-4" />}
                      >
                        Режим экзамена
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="primary"
                      onClick={() => runScenario(scenario, { exam: false })}
                      startContent={<ArrowRight className="h-4 w-4" />}
                    >
                      {done > 0 ? "Продолжить" : "Начать"}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        <section aria-label="Клавиатура" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-text-secondary">
            Или просто разберитесь с клавиатурой
          </h2>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ["blind", "Слепая печать", Type],
                ["layout", "Устройство клавиатуры", Keyboard],
                ["keyinfo", "Что за клавиша?", CircleHelp],
              ] as const
            ).map(([view, title, Icon]) => (
              <button
                key={view}
                type="button"
                onClick={() => openKeyboard(view)}
                className="flex items-center gap-3 rounded-xl border border-border-subtle bg-bg-card px-4 py-3 text-left text-sm font-medium transition-colors hover:border-border-strong"
              >
                <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                {title}
              </button>
            ))}
          </div>
        </section>

        <footer className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-text-secondary">
          <button
            type="button"
            onClick={() => {
              skipOnboarding();
              navigate(ROUTES.SANDBOX);
            }}
            className="hover:text-text-primary hover:underline"
          >
            Пропустить, выбрать модуль вручную
          </button>
          {hasProgress && (
            <>
              <Link
                to={ROUTES.SANDBOX}
                className="hover:text-text-primary hover:underline"
              >
                Вернуться в тренажёр
              </Link>
              <Link
                to={ROUTES.RESULTS}
                className="inline-flex items-center gap-1.5 hover:text-text-primary hover:underline"
              >
                <Trophy className="h-3.5 w-3.5" />
                Мой результат
              </Link>
            </>
          )}
          <Link
            to={ROUTES.TEACHER}
            className="ml-auto hover:text-text-primary hover:underline"
          >
            Для ментора
          </Link>
        </footer>
      </div>
    </div>
  );
}
