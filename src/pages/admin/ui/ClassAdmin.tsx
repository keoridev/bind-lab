import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { COURSE_TOPICS, LEVELS_BY_TOPIC, TOPIC_META } from "@/entities/level";
import { formatClassCode } from "@/features/profiles";
import { cleanPlayerName, cn, isRealPlayerName } from "@/shared/lib";
import {
  addStudents,
  type AdminClass,
  type AdminStudent,
  changeCode,
  createClass,
  deleteClass,
  deleteStudent,
  fetchClasses,
  NameTakenError,
  renameStudent,
} from "../api/classAdminApi";
import { SetupNeededError } from "../api/raceAdminApi";
import { lastSeen, parseNames, readStudent } from "../model/classProgress";
import { ClassSteps } from "./ClassSteps";
import { RenameForm } from "./RenameForm";
import { SetupGuide } from "./SetupGuide";
import { btnIcon, btnMain, btnPlain, panel } from "./styles";

type LoadState =
  | { kind: "loading" }
  | { kind: "setup" }
  | { kind: "error" }
  | { kind: "ready"; classes: AdminClass[] };

async function loadState(): Promise<LoadState> {
  try {
    return { kind: "ready", classes: await fetchClasses() };
  } catch (e) {
    return { kind: e instanceof SetupNeededError ? "setup" : "error" };
  }
}

const FIELD =
  "rounded-lg border border-border-strong bg-bg-primary px-3 text-base text-text-primary";

/** Классы учителя: код для входа, список детей и кто на каком уроке. */
export function ClassAdmin({ userId }: { userId: string }) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [nameMissing, setNameMissing] = useState(false);

  const load = async () => setState(await loadState());
  useEffect(() => {
    let alive = true;
    void loadState().then((next) => {
      if (alive) setState(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  /** true — получилось. */
  const run = async (action: () => Promise<unknown>, done: string): Promise<boolean> => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      await load();
      return true;
    } catch (e) {
      toast.error(
        e instanceof NameTakenError
          ? "Такое имя в классе уже есть. Добавь первую букву фамилии."
          : "Не получилось. Проверь интернет и попробуй ещё раз.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === "loading") return <p className="p-4 text-text-secondary">Загружаем классы…</p>;
  if (state.kind === "setup") {
    return <SetupGuide userId={userId} title="Осталось включить классы" onRetry={() => void load()} />;
  }
  if (state.kind === "error") {
    return (
      <div className={cn(panel, "mx-auto max-w-xl")} role="alert">
        <p className="text-base text-text-primary">Не получилось загрузить классы. Проверь интернет.</p>
        <button type="button" onClick={() => void load()} className={cn(btnPlain, "mt-3")}>
          <RefreshCw className="h-4 w-4" />
          Повторить
        </button>
      </div>
    );
  }

  const { classes } = state;
  const current = classes.find((c) => c.id === selected) ?? classes[0];
  const showForm = creating || classes.length === 0;

  const submitClass = (e: FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) {
      setNameMissing(true);
      document.getElementById("class-name")?.focus();
      return;
    }
    void run(() => createClass(name), `Класс «${name}» создан`).then((ok) => {
      if (!ok) return;
      setNewName("");
      setCreating(false);
      void fetchClasses()
        .then((list) => setSelected(list[list.length - 1]?.id ?? null))
        .catch(() => {});
    });
  };

  // Подсказки нужны, пока никто из детей ещё не занимался
  const step = !current
    ? 0
    : current.students.length === 0
      ? 1
      : current.students.every((s) => !s.updatedAt)
        ? 2
        : null;

  return (
    <div className="flex flex-col gap-4">
      {step !== null && <ClassSteps current={creating ? 0 : step} />}

      {classes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {classes.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === current?.id}
              onClick={() => setSelected(c.id)}
              className={cn(btnPlain, c.id === current?.id && "border-accent font-bold")}
            >
              {c.name}
            </button>
          ))}
          <button type="button" onClick={() => setCreating((v) => !v)} className={btnPlain}>
            Новый класс
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={submitClass} className={cn(panel, "max-w-xl")}>
          <label htmlFor="class-name" className="text-lg font-bold text-text-primary">
            Как называется класс?
          </label>
          <p className="mt-1 text-base text-text-secondary">Почта и пароль детям не нужны.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              id="class-name"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setNameMissing(false);
              }}
              aria-invalid={nameMissing}
              autoComplete="off"
              maxLength={40}
              placeholder="Название класса"
              className={cn(FIELD, "h-10 min-w-40 flex-1")}
            />
            <button type="submit" disabled={busy} className={btnMain}>
              Создать класс
            </button>
          </div>
          {nameMissing && (
            <p role="alert" className="mt-2 text-base font-semibold text-error">
              Сначала напиши название класса.
            </p>
          )}
        </form>
      )}

      {current && (
        <ClassView key={current.id} info={current} busy={busy} run={run} onRefresh={() => void load()} />
      )}
    </div>
  );
}

interface ClassViewProps {
  info: AdminClass;
  busy: boolean;
  run: (action: () => Promise<unknown>, done: string) => Promise<boolean>;
  onRefresh: () => void;
}

function ClassView({ info, busy, run, onRefresh }: ClassViewProps) {
  const [names, setNames] = useState("");
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const rows = useMemo(
    () => info.students.map((s) => ({ ...s, view: readStudent(s.progress) })),
    [info.students],
  );

  const submitNames = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseNames(names, info.students.map((s) => s.name));
    const left = [...parsed.repeated, ...parsed.bad].join("\n");
    const say = [
      parsed.repeated.length > 0 &&
        `Уже есть: ${parsed.repeated.join(", ")}. Тёзкам добавь первую букву фамилии.`,
      parsed.bad.length > 0 && `Нужно от 2 до 18 букв: ${parsed.bad.join(", ")}.`,
    ]
      .filter(Boolean)
      .join(" ");
    if (parsed.names.length === 0) {
      setNote(say || "Напиши хотя бы одно имя.");
      return;
    }
    void run(() => addStudents(info.id, parsed.names), `Добавлено имён: ${parsed.names.length}`).then((ok) => {
      if (!ok) return;
      setNames(left);
      setNote(say);
    });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?class=${info.code}`);
      toast.success("Ссылка скопирована");
    } catch {
      toast.error("Браузер не дал скопировать. Назови детям код.");
    }
  };

  const rename = (student: AdminStudent, to: string) => {
    const next = cleanPlayerName(to);
    if (next === student.name) return setEditing(null);
    if (!isRealPlayerName(next)) return void toast.error("В имени должно быть хотя бы две буквы.");
    void run(() => renameStudent(student.id, next), `Теперь это «${next}»`).then((ok) => {
      if (ok) setEditing(null);
    });
  };

  return (
    <>
      <section
        className={cn(panel, rows.length === 0 && "order-1")}
        aria-label={`Код класса ${info.name}`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Код класса {info.name}</h2>
            <p
              className="mt-1 text-4xl font-extrabold tracking-wider text-text-primary tabular-nums"
              data-testid="class-code"
            >
              {formatClassCode(info.code)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void copyLink()} className={btnMain}>
              Скопировать ссылку
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Сменить код? Старый перестанет работать, и всем детям нужно будет войти по новому. Уроки сохранятся.",
                  )
                ) {
                  void run(() => changeCode(info.id), "Код новый");
                }
              }}
              className={btnPlain}
            >
              Сменить код
            </button>
          </div>
        </div>
        <p className="mt-3 max-w-2xl text-base text-text-secondary">
          Ребёнок нажимает на главной «Кто занимается?», вводит код и выбирает своё имя. Дома то же
          самое, уроки продолжатся с того же места. Код давай только своим: по нему видны имена класса.
        </p>
      </section>

      <section className={panel} aria-labelledby="class-students">
        <div className="flex items-center justify-between gap-3">
          <h2 id="class-students" className="text-lg font-bold text-text-primary">
            Ученики: {rows.length}
          </h2>
          <button type="button" onClick={onRefresh} disabled={busy} className={btnPlain}>
            <RefreshCw className="h-4 w-4" />
            Обновить
          </button>
        </div>
        {rows.length > 0 && (
          <div className="relative mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Прогресс класса">
            <table className="w-full min-w-[860px] text-left text-base" data-testid="class-table">
              <thead className="text-sm text-text-secondary">
                <tr className="border-b border-border-subtle">
                  <th className="py-2 pr-3 font-semibold">Имя</th>
                  {COURSE_TOPICS.map((t) => (
                    <th key={t} className="px-3 py-2 text-right font-semibold">
                      {TOPIC_META[t].title}, из&nbsp;{LEVELS_BY_TOPIC[t].length}
                    </th>
                  ))}
                  <th className="px-3 py-2 font-semibold">Сейчас на уроке</th>
                  <th className="px-3 py-2 font-semibold">Занятие</th>
                  <th className="py-2">
                    <span className="sr-only">Действия</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-text-primary">
                {rows.map((s) =>
                  editing === s.id ? (
                    <tr key={s.id}>
                      <td colSpan={COURSE_TOPICS.length + 4} className="py-2">
                        <RenameForm
                          name={s.name}
                          busy={busy}
                          onSave={(to) => rename(s, to)}
                          onCancel={() => setEditing(null)}
                        />
                      </td>
                    </tr>
                  ) : (
                    <tr key={s.id}>
                      <th scope="row" className="py-2 pr-3 font-bold whitespace-nowrap">
                        {s.name}
                      </th>
                      {COURSE_TOPICS.map((t) => (
                        <td key={t} className="px-3 py-2 text-right tabular-nums">
                          {s.view.done[t] ?? 0}
                        </td>
                      ))}
                      <td className="px-3 py-2">
                        {s.updatedAt && s.view.current}
                        {s.view.stuck && (
                          <strong className="block text-sm text-error">
                            Не получается, ошибок: {s.view.mistakes}
                          </strong>
                        )}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-text-secondary">
                        {lastSeen(s.updatedAt)}
                      </td>
                      <td className="py-1 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setEditing(s.id)}
                          aria-label={`Исправить имя ${s.name}`}
                          title="Исправить имя"
                          className={btnIcon}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm(`Убрать «${s.name}» из класса? Прогресс удалится, вернуть его нельзя.`)) {
                              void run(() => deleteStudent(s.id), `«${s.name}» больше нет в классе`);
                            }
                          }}
                          aria-label={`Убрать ${s.name} из класса`}
                          title="Убрать из класса"
                          className={btnIcon}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}

        <form onSubmit={submitNames} className="mt-5 max-w-xl">
          <label htmlFor="class-names" className="text-base font-bold text-text-primary">
            Добавить учеников
          </label>
          <p className="text-base text-text-secondary">
            Каждое имя с новой строки. Лучше без фамилий, а тёзкам хватит первой буквы: «Лиса А», «Лиса Б».
          </p>
          <textarea
            id="class-names"
            value={names}
            onChange={(e) => {
              setNames(e.target.value);
              setNote("");
            }}
            rows={4}
            className={cn(FIELD, "mt-2 w-full py-2")}
          />
          {note && (
            <p role="alert" className="mt-1 text-base font-semibold text-error">
              {note}
            </p>
          )}
          <button type="submit" disabled={busy} className={cn(btnMain, "mt-2")}>
            Добавить
          </button>
        </form>
      </section>

      <div className={rows.length === 0 ? "order-2" : undefined}>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (
              window.confirm(
                `Удалить класс «${info.name}» и прогресс всех учеников (${rows.length})? Вернуть нельзя.`,
              )
            ) {
              void run(() => deleteClass(info.id), `Класс «${info.name}» удалён`);
            }
          }}
          className={btnPlain}
        >
          <Trash2 className="h-4 w-4" />
          Удалить класс
        </button>
      </div>
    </>
  );
}
