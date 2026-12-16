import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, RefreshCw } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  LEVELS_BY_TOPIC,
  TOPIC_META,
  TOPIC_ORDER,
  type TopicKey,
} from "@/entities/level";
import { buildLaunchLink, sanitizeGroupCode } from "@/entities/session";
import {
  fetchGroupResults,
  isGroupSyncConfigured,
  type GroupResultRow,
} from "@/features/group-sync";
import { ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";
import { groupByStudent } from "../model";

const POLL_MS = 5000;

export function TeacherPage() {
  const [params, setParams] = useSearchParams();
  const group = sanitizeGroupCode(params.get("group"));
  const configured = isGroupSyncConfigured();

  const [groupDraft, setGroupDraft] = useState(group ?? "");
  const [module, setModule] = useState<TopicKey | "">("");
  const [exam, setExam] = useState(false);

  const [rows, setRows] = useState<GroupResultRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const draftCode = sanitizeGroupCode(groupDraft);
  const link = draftCode
    ? buildLaunchLink(window.location.origin, {
        group: draftCode,
        module: module || null,
        exam,
      })
    : "";

  // Таблица обновляется опросом раз в несколько секунд
  useEffect(() => {
    if (!group || !configured) return;
    const controller = new AbortController();
    const load = () =>
      fetchGroupResults(group, controller.signal)
        .then((data) => {
          setRows(data);
          setError(null);
          setUpdatedAt(new Date());
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setError(err instanceof Error ? err.message : "Не удалось загрузить");
        });
    load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      controller.abort();
      window.clearInterval(id);
    };
  }, [group, configured]);

  const students = useMemo(() => groupByStudent(rows), [rows]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Ссылка скопирована");
    } catch {
      toast.error("Не удалось скопировать, выделите ссылку вручную");
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary px-4 py-6 text-text-primary sm:px-5">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4">
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-semibold tracking-tight">
            BindLab · Кабинет ментора
          </h1>
          <Link
            to={ROUTES.HOME}
            className="text-sm text-text-secondary hover:text-text-primary hover:underline"
          >
            На главную
          </Link>
        </header>

        <section className="flex flex-col gap-3 rounded-[14px] border border-border-subtle bg-bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Link2 className="h-4 w-4 text-accent" />
            Ссылка для группы
          </h2>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-text-secondary">
              Код группы
              <input
                value={groupDraft}
                onChange={(e) => setGroupDraft(e.target.value)}
                maxLength={32}
                placeholder="FE-24"
                className="h-10 w-36 rounded-xl border border-border-subtle bg-bg-primary px-3 font-mono text-sm text-text-primary outline-none focus:border-accent"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-text-secondary">
              Модуль
              <select
                value={module}
                onChange={(e) => setModule(e.target.value as TopicKey | "")}
                className="h-10 rounded-xl border border-border-subtle bg-bg-primary px-3 text-sm text-text-primary outline-none focus:border-accent"
              >
                <option value="">Выбор на стартовом экране</option>
                {TOPIC_ORDER.map((t) => (
                  <option key={t} value={t}>
                    {TOPIC_META[t].title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={exam}
                onChange={(e) => setExam(e.target.checked)}
                className="h-4 w-4 accent-[var(--bl-accent)]"
              />
              Режим экзамена
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code
              className="min-h-10 flex-1 break-all rounded-xl border border-border-subtle bg-bg-primary px-3 py-2.5 font-mono text-xs text-text-secondary"
              data-testid="launch-link"
            >
              {link || "Введите код группы: латиница, цифры, «-» и «_»"}
            </code>
            <Button
              variant="primary"
              disabled={!link}
              onClick={copyLink}
              startContent={<Copy className="h-4 w-4" />}
            >
              Копировать
            </Button>
            <Button
              disabled={!draftCode}
              onClick={() => setParams({ group: draftCode ?? "" })}
              startContent={<Check className="h-4 w-4" />}
            >
              Показать таблицу
            </Button>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-[14px] border border-border-subtle bg-bg-card p-5 shadow-card">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">
              {group ? `Группа ${group}` : "Таблица группы"}
            </h2>
            {updatedAt && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-text-muted">
                <RefreshCw className="h-3 w-3" />
                {updatedAt.toLocaleTimeString("ru-RU")}
              </span>
            )}
          </div>

          {!configured && (
            <p className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-text-secondary">
              Таблица не подключена: задайте <code>VITE_SUPABASE_URL</code> и{" "}
              <code>VITE_SUPABASE_ANON_KEY</code> и создайте таблицу из{" "}
              <code>docs/supabase.sql</code>. Ссылки для группы работают и без этого.
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-error">
              Ошибка загрузки: {error}
            </p>
          )}
          {configured && !group && (
            <p className="text-sm text-text-secondary">
              Введите код группы выше и нажмите «Показать таблицу».
            </p>
          )}
          {configured && group && students.length === 0 && !error && (
            <p className="text-sm text-text-secondary">
              Пока никто не прошёл ни одного уровня. Таблица обновляется сама.
            </p>
          )}

          {students.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border-subtle text-left text-xs text-text-secondary">
                    <th className="py-2 pr-3 font-medium">Ученик</th>
                    {TOPIC_ORDER.map((t) => (
                      <th key={t} className="px-2 py-2 font-medium">
                        {TOPIC_META[t].title}
                      </th>
                    ))}
                    <th className="px-2 py-2 font-medium">Точность</th>
                    <th className="py-2 pl-2 font-medium">Частые ошибки</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s.name} className="border-b border-border-subtle/60">
                      <td className="py-2 pr-3 font-medium">{s.name}</td>
                      {TOPIC_ORDER.map((t) => {
                        const m = s.modules[t];
                        const total = LEVELS_BY_TOPIC[t].length;
                        return (
                          <td
                            key={t}
                            className={
                              "px-2 py-2 font-mono " +
                              (m && m.score >= total
                                ? "text-success"
                                : "text-text-primary")
                            }
                          >
                            {m ? `${m.score}/${total}` : "—"}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2 font-mono">{s.accuracy}%</td>
                      <td className="py-2 pl-2 text-xs text-text-secondary">
                        {s.mistakes
                          .slice(0, 2)
                          .map((m) => `${m.combo} ×${m.count}`)
                          .join(", ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
