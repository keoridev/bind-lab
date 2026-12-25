import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, RefreshCw, RotateCcw, Save, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import {
  type AdminAccess,
  checkAdminAccess,
  deleteLevelContent,
  getLevelContentRow,
  LEVELS_BY_TOPIC,
  saveLevelContent,
  useLevelContentVersion,
  type EditableTopic,
} from "@/entities/level";
import { useSessionStore } from "@/entities/session";
import { AuthSection, useAuthStore } from "@/features/auth";
import { isSupabaseConfigured } from "@/shared/api";
import { ROUTES } from "@/shared/config";
import { cn } from "@/shared/lib";
import { TaskVerifier } from "@/widgets/fix-code-simulator";
import { draftFromLevel, draftToData, hasBuiltInLogic, newDraft, parseChecks, type Draft } from "../model/draft";
import { CHECK_HELP } from "../model/checkHelp";
import { ClassAdmin } from "./ClassAdmin";
import { RaceAdmin } from "./RaceAdmin";
import { SetupGuide } from "./SetupGuide";
import { btnPlain } from "./styles";

const TOPIC_TITLES: Record<EditableTopic, string> = { notepad: "Блокнот", fixcode: "Почини код" };

type Section = "classes" | "races" | "levels";
const SECTIONS: { id: Section; title: string; hint: string }[] = [
  { id: "classes", title: "Классы", hint: "Список детей и кто что прошёл." },
  { id: "races", title: "Гонки", hint: "Кто побеждал в гонке печати. Здесь можно исправить имя." },
  {
    id: "levels",
    title: "Уровни",
    hint: "Свои задания для «Блокнота» и «Почини код». Можно не трогать: уроки уже готовы.",
  },
];

/** Админка учителя: классы, общий топ гонок и уровни («Блокнот» и «Почини код»). */
export function AdminPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const [adminCheck, setAdminCheck] = useState<{ userId: string; access: AdminAccess } | null>(null);
  const [section, setSection] = useState<Section>("classes");
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void checkAdminAccess(userId).then((next) => {
      if (alive) setAdminCheck({ userId, access: next });
    });
    return () => {
      alive = false;
    };
  }, [userId]);

  const access = userId && adminCheck?.userId === userId ? adminCheck.access : null;

  const retry = async () => {
    if (!userId) return;
    const next = await checkAdminAccess(userId);
    setAdminCheck({ userId, access: next });
    if (next === "no") toast.error("Доступа пока нет. Проверь, что в Supabase нажали Run и не было ошибки.", { id: "admin-access" });
    if (next === "offline") toast.error("База не ответила. Проверь интернет.", { id: "admin-access" });
    if (next === "yes") toast.success("Готово, доступ есть", { id: "admin-access" });
  };

  const back = (
    <button
      type="button"
      onClick={() => navigate(ROUTES.SANDBOX)}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary"
    >
      <ArrowLeft className="h-3.5 w-3.5" />К тренажёру
    </button>
  );

  let body: ReactNode;
  if (!isSupabaseConfigured) {
    body = <Notice title="Supabase не подключён">Админке нужна база: задай VITE_SUPABASE_URL и VITE_SUPABASE_PUBLISHABLE_KEY.</Notice>;
  } else if (!initialized || (user && access === null)) {
    body = <Notice title="Проверяем доступ…" />;
  } else if (!user) {
    body = (
      <div className="mx-auto flex max-w-md flex-col gap-3">
        <Notice title="Войди в аккаунт">Админка только для учителя. Если аккаунта ещё нет, создай его здесь же.</Notice>
        <AuthSection />
      </div>
    );
  } else if (access === "offline") {
    body = (
      <Notice title="База не ответила">
        Проверь интернет и попробуй ещё раз.
        <div className="mt-3">
          <button type="button" onClick={() => void retry()} className={btnPlain}>
            <RefreshCw className="h-4 w-4" />
            Повторить
          </button>
        </div>
      </Notice>
    );
  } else if (access !== "yes") {
    body = (
      <SetupGuide
        userId={user.id}
        email={user.email}
        title="У этого аккаунта пока нет доступа"
        onRetry={() => void retry()}
      />
    );
  } else {
    body =
      section === "classes" ? (
        <ClassAdmin userId={user.id} />
      ) : section === "races" ? (
        <RaceAdmin userId={user.id} />
      ) : (
        <AdminEditor />
      );
  }

  return (
    <div className="min-h-screen bg-bg-primary">
      <header className="flex flex-wrap items-center gap-3 border-b border-border-subtle bg-bg-card px-4 py-3">
        {back}
        <h1 className="text-lg font-bold text-text-primary">Админка</h1>
        {access === "yes" && (
          <nav aria-label="Разделы админки" className="flex gap-1">
            {SECTIONS.map((x) => (
              <button
                key={x.id}
                type="button"
                aria-current={section === x.id ? "page" : undefined}
                onClick={() => setSection(x.id)}
                className={cn(
                  "min-h-10 cursor-pointer rounded-lg px-4 text-sm font-semibold",
                  section === x.id
                    ? "bg-accent text-white"
                    : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
                )}
              >
                {x.title}
              </button>
            ))}
          </nav>
        )}
      </header>
      <div className="mx-auto max-w-[1400px] p-4">
        {access === "yes" && (
          <p className="mb-4 text-base text-text-secondary">
            {SECTIONS.find((x) => x.id === section)?.hint} Эту страницу видишь только ты, не дети.
          </p>
        )}
        {body}
      </div>
    </div>
  );
}

function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-border-subtle bg-bg-card p-5 text-sm text-text-secondary">
      <div className="mb-1 flex items-center gap-2 text-base font-semibold text-text-primary">
        {title}
      </div>
      {children}
    </div>
  );
}

function AdminEditor() {
  useLevelContentVersion(); // перерисовка списка после сохранения
  const navigate = useNavigate();
  const switchTopic = useSessionStore((s) => s.switchTopic);
  const goToLevel = useSessionStore((s) => s.goToLevel);
  const setLabSection = useSessionStore((s) => s.setLabSection);
  const [topic, setTopic] = useState<EditableTopic>("notepad");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const levels = LEVELS_BY_TOPIC[topic];
  const stages = useMemo(
    () => [...new Set(LEVELS_BY_TOPIC.fixcode.map((l) => l.stageLabel).filter((s): s is string => !!s))],
    // список этапов меняется только с уровнями
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [levels.length],
  );

  const select = (id: string) => {
    const level = levels.find((l) => l.id === id);
    if (level) setDraft(draftFromLevel(level, topic));
  };

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => (d ? { ...d, [key]: value } : d));

  const { errors } = draft ? draftToData(draft) : { errors: [] as string[] };
  const row = draft ? getLevelContentRow(draft.id) : undefined;

  const save = async () => {
    if (!draft) return;
    const { data, errors: errs } = draftToData(draft);
    if (!data) {
      toast.error(errs[0] ?? "Проверь поля");
      return;
    }
    setSaving(true);
    const err = await saveLevelContent({
      id: draft.id,
      topic: draft.topic,
      position: row?.position ?? (draft.isCustom ? Math.floor(Date.now() / 1000) : 0),
      is_custom: draft.isCustom,
      data,
    });
    setSaving(false);
    if (err) toast.error(`Не сохранилось: ${err}`);
    else {
      toast.success("Сохранено — ученики увидят изменения при следующей загрузке");
      setDraft((d) => (d ? { ...d, isNew: false } : d));
    }
  };

  const remove = async () => {
    if (!draft) return;
    const question = draft.isCustom
      ? `Удалить уровень «${draft.title}»? Это нельзя отменить.`
      : `Вернуть уровень «${draft.title}» к исходному виду? Твои правки пропадут.`;
    if (!window.confirm(question)) return;
    if (draft.isNew) {
      setDraft(null);
      return;
    }
    setSaving(true);
    const err = await deleteLevelContent(draft.id);
    setSaving(false);
    if (err) toast.error(`Не получилось: ${err}`);
    else {
      toast.success(draft.isCustom ? "Уровень удалён" : "Вернули как было");
      const level = LEVELS_BY_TOPIC[draft.topic].find((l) => l.id === draft.id);
      setDraft(level ? draftFromLevel(level, draft.topic) : null);
    }
  };

  const openInTrainer = () => {
    if (!draft) return;
    const index = LEVELS_BY_TOPIC[draft.topic].findIndex((l) => l.id === draft.id);
    if (index < 0) return;
    switchTopic(draft.topic);
    if (draft.topic === "fixcode") setLabSection("fixcode");
    goToLevel(index);
    navigate(ROUTES.SANDBOX);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
      {/* ===== Список ===== */}
      <aside className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-bg-card p-3">
        <div className="inline-flex rounded-lg bg-bg-elevated p-0.5" role="tablist">
          {(Object.keys(TOPIC_TITLES) as EditableTopic[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={topic === t}
              onClick={() => {
                setTopic(t);
                setDraft(null);
              }}
              className={cn(
                "flex-1 cursor-pointer rounded-md px-3 py-1 text-xs",
                topic === t ? "bg-bg-card font-semibold text-text-primary shadow-card" : "text-text-secondary",
              )}
            >
              {TOPIC_TITLES[t]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setDraft(newDraft(topic, topic === "fixcode" ? (stages[0] ?? "") : ""))}
          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
        >
          <Plus className="h-3.5 w-3.5" />
          Новый уровень
        </button>
        <ul className="flex max-h-[70vh] flex-col gap-0.5 overflow-y-auto" aria-label="Уровни">
          {levels.map((l) => {
            const r = getLevelContentRow(l.id);
            return (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => select(l.id)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px]",
                    draft?.id === l.id ? "bg-bg-elevated font-semibold text-text-primary" : "text-text-secondary hover:bg-bg-elevated",
                  )}
                >
                  <span className="w-5 shrink-0 text-right font-mono text-[11px] text-text-muted">{l.order}</span>
                  <span className="min-w-0 flex-1 truncate">{l.title}</span>
                  {r?.is_custom ? (
                    <Badge>новый</Badge>
                  ) : r ? (
                    <Badge>изменён</Badge>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* ===== Форма ===== */}
      <section className="rounded-xl border border-border-subtle bg-bg-card p-4">
        {!draft ? (
          <HowTo topic={topic} />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-text-primary">
                {draft.isNew ? "Новый уровень" : draft.title}
              </h2>
              <span className="font-mono text-[11px] text-text-muted">{draft.id}</span>
              <div className="ml-auto flex flex-wrap gap-2">
                {!draft.isNew && (
                  <button type="button" onClick={openInTrainer} className={btnGhost}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    Открыть в тренажёре
                  </button>
                )}
                {(draft.isCustom || row) && (
                  <button type="button" onClick={remove} disabled={saving} className={btnGhost}>
                    {draft.isCustom ? <Trash2 className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                    {draft.isCustom ? "Удалить" : "Вернуть как было"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={save}
                  disabled={saving || errors.length > 0}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Сохраняем…" : "Сохранить"}
                </button>
              </div>
            </div>

            {errors.length > 0 && (
              <ul className="rounded-lg border border-error/40 bg-error/[0.06] px-4 py-2 text-[12.5px] text-text-primary" data-testid="admin-errors">
                {errors.map((e) => (
                  <li key={e}>• {e}</li>
                ))}
              </ul>
            )}

            <Group title="Тексты уровня">
              <Field label="Название">
                <input className={input} value={draft.title} onChange={(e) => set("title", e.target.value)} />
              </Field>
              <Field label="Описание задания">
                <textarea className={cn(input, "h-16")} value={draft.desc} onChange={(e) => set("desc", e.target.value)} />
              </Field>
              <Field label="Шаги — по одному на строку" hint="Формат: «Что сделать||пояснение мелким шрифтом». До 5 шагов.">
                <textarea className={cn(input, "h-24 font-mono text-[12px]")} value={draft.stepsText} onChange={(e) => set("stepsText", e.target.value)} />
              </Field>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <Field label="Зачем это нужно (в жизни)">
                  <input className={input} value={draft.life} onChange={(e) => set("life", e.target.value)} />
                </Field>
                <Field label="Подпись комбинации" hint="Например «Ctrl + C» или «CSS».">
                  <input className={input} value={draft.comboLabel} onChange={(e) => set("comboLabel", e.target.value)} />
                </Field>
              </div>
              {draft.topic === "fixcode" && (
                <Field label="Этап" hint="Новая задача встанет в конец этапа. Можно вписать новый этап.">
                  <input className={input} list="admin-stages" value={draft.stageLabel} onChange={(e) => set("stageLabel", e.target.value)} />
                  <datalist id="admin-stages">
                    {stages.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </Field>
              )}
            </Group>

            {draft.topic === "notepad" &&
              (hasBuiltInLogic(draft) ? (
                <p className="rounded-lg bg-bg-elevated px-3 py-2 text-[12.5px] text-text-secondary">
                  У этого уровня своя логика проверки в коде (горячие клавиши), поэтому здесь правятся только тексты.
                </p>
              ) : (
                <NotepadFields draft={draft} set={set} />
              ))}

            {draft.topic === "fixcode" && <FixcodeFields draft={draft} set={set} />}
          </div>
        )}
      </section>
    </div>
  );
}

type Setter = <K extends keyof Draft>(key: K, value: Draft[K]) => void;

function HowTo({ topic }: { topic: EditableTopic }) {
  const steps =
    topic === "notepad"
      ? [
          "Выбери уровень слева — или нажми «Новый уровень».",
          "Впиши название, описание и шаги (по одному на строке).",
          "«Стартовый текст» — что видит ученик, «|» — где стоит курсор. «Что должно получиться» — итог.",
          "Нажми «Сохранить». «Открыть в тренажёре» — сразу попробовать самому.",
        ]
      : [
          "Выбери задачу слева — или нажми «Новый уровень».",
          "Впиши тексты и выбери этап (задача встанет в его конец).",
          "Вставь сломанный код и решение, добавь проверки (клик по типу справа — готовый пример).",
          "Нажми «Проверить уровень»: старт должен не проходить, решение — проходить. Потом «Сохранить».",
        ];
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <h2 className="text-base font-bold text-text-primary">Как работать</h2>
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-snug text-text-secondary">
        {steps.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <p className="text-[12px] text-text-muted">
        Встроенные уровни можно править, но не удалять: кнопка «Вернуть как было» отменяет правки. Удалять можно только
        уровни, которые создал ты.
      </p>
    </div>
  );
}

function NotepadFields({ draft, set }: { draft: Draft; set: Setter }) {
  return (
    <Group title="Было → стало">
      <Field label="Подсказка в левой панели">
        <textarea className={cn(input, "h-16")} value={draft.source} onChange={(e) => set("source", e.target.value)} />
      </Field>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Field label="Стартовый текст" hint="«|» — где будет стоять курсор. Ровно один.">
          <textarea className={cn(input, "h-32 font-mono text-[12px]")} value={draft.start} onChange={(e) => set("start", e.target.value)} />
        </Field>
        <Field label="Что должно получиться">
          <textarea className={cn(input, "h-32 font-mono text-[12px]")} value={draft.expected} onChange={(e) => set("expected", e.target.value)} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-[12.5px] text-text-secondary">
        <input type="checkbox" checked={draft.looseSpaces} onChange={(e) => set("looseSpaces", e.target.checked)} />
        Не придираться к лишним пробелам
      </label>
    </Group>
  );
}

function FixcodeFields({ draft, set }: { draft: Draft; set: Setter }) {
  const parsed = parseChecks(draft.checksText);
  const addExample = (json: string) => {
    const current = parseChecks(draft.checksText).checks ?? [];
    set("checksText", JSON.stringify([...current, JSON.parse(json)], null, 2));
  };

  return (
    <>
      <Group title="Задача">
        <Field label="Цель (что должно получиться)">
          <input className={input} value={draft.goal} onChange={(e) => set("goal", e.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Field label="Родитель для «Коробок»" hint="CSS-селектор, например .row">
            <input className={cn(input, "font-mono")} value={draft.focus} onChange={(e) => set("focus", e.target.value)} />
          </Field>
          <label className="flex items-center gap-2 pt-5 text-[12.5px] text-text-secondary">
            <input type="checkbox" checked={draft.editHtml} onChange={(e) => set("editHtml", e.target.checked)} />
            Ученик правит HTML
          </label>
          <label className="flex items-center gap-2 pt-5 text-[12.5px] text-text-secondary">
            <input type="checkbox" checked={draft.editCss} onChange={(e) => set("editCss", e.target.checked)} />
            Ученик правит CSS
          </label>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Старт: HTML (сломанный)">
            <textarea className={code} value={draft.starterHtml} onChange={(e) => set("starterHtml", e.target.value)} />
          </Field>
          <Field label="Решение: HTML">
            <textarea className={code} value={draft.solutionHtml} onChange={(e) => set("solutionHtml", e.target.value)} />
          </Field>
          <Field label="Старт: CSS">
            <textarea className={code} value={draft.starterCss} onChange={(e) => set("starterCss", e.target.value)} />
          </Field>
          <Field label="Решение: CSS">
            <textarea className={code} value={draft.solutionCss} onChange={(e) => set("solutionCss", e.target.value)} />
          </Field>
        </div>
        <p className="text-[11.5px] text-text-muted">
          Решение ученику не показывается — по нему рисуется образец «Как должно выглядеть» и проверяется сам уровень.
        </p>
      </Group>

      <Group title="Подсказки и разбор">
        <Field label="Подсказки — 2–3, по одной на строку" hint="1-я: куда смотреть, 2-я: в чём ошибка, 3-я: что сделать.">
          <textarea className={cn(input, "h-20")} value={draft.hintsText} onChange={(e) => set("hintsText", e.target.value)} />
        </Field>
        <Field label="Почему так работает (после успеха)">
          <textarea className={cn(input, "h-16")} value={draft.explanation} onChange={(e) => set("explanation", e.target.value)} />
        </Field>
      </Group>

      <Group title="Проверки">
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
          <Field label="JSON — массив проверок" hint="Смотрят на готовую страницу, а не на текст кода.">
            <textarea
              className={cn(code, "h-56", parsed.error && "border-error/60")}
              value={draft.checksText}
              onChange={(e) => set("checksText", e.target.value)}
              spellCheck={false}
            />
          </Field>
          <div className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg bg-bg-elevated p-2">
            <span className="text-[11px] font-semibold text-text-secondary">Типы проверок (клик — добавить пример)</span>
            {CHECK_HELP.map((c) => (
              <button
                key={c.type}
                type="button"
                onClick={() => addExample(c.example)}
                className="cursor-pointer rounded-md px-2 py-1 text-left hover:bg-bg-card"
              >
                <span className="font-mono text-[11.5px] text-text-primary">{c.type}</span>
                <span className="block text-[11px] leading-snug text-text-muted">{c.text}</span>
              </button>
            ))}
          </div>
        </div>
        <TaskVerifier
          starter={{ html: draft.starterHtml, css: draft.starterCss }}
          solution={{ html: draft.solutionHtml, css: draft.solutionCss }}
          focus={draft.focus || "body"}
          checks={parsed.checks}
        />
      </Group>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-lg border border-border-subtle p-3">
      <legend className="px-1 text-[12px] font-semibold text-text-muted">{title}</legend>
      {children}
    </fieldset>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-text-primary">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-text-muted">{hint}</span>}
    </label>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="shrink-0 rounded-full bg-bg-elevated px-1.5 py-px text-[10px] font-medium text-text-muted">{children}</span>;
}

const input =
  "w-full rounded-lg border border-border-subtle bg-bg-primary/60 px-2.5 py-1.5 text-[13px] text-text-primary outline-none focus:border-accent";
const code = cn(input, "h-40 font-mono text-[12px] leading-5");
const btnGhost =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs font-medium text-text-secondary hover:text-text-primary disabled:opacity-50";
