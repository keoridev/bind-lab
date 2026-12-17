import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Lightbulb,
  Play,
  RotateCcw,
  XCircle,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn, soundSynth } from "@/shared/lib";
import {
  clearDraft,
  loadDraft,
  readBoxesPref,
  saveDraft,
  writeBoxesPref,
} from "../model/drafts";
import { runChecks } from "../model/runChecks";
import { BOX_COLORS, syncScene } from "../model/scene";
import { FIXCODE_TASKS } from "../model/tasks";
import type { CodeState, FixCodeTask } from "../model/types";
import { CodeEditor } from "./CodeEditor";
import { LiveScene } from "./LiveScene";

interface FixCodeSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  examMode: boolean;
  onStartTimer: () => void;
  onSolved: () => void;
  onMistake: (reason: string) => void;
}

type Result =
  | { kind: "error"; failures: string[] }
  | { kind: "success" }
  | null;

type Tab = "html" | "css";

const HINT_TITLES = ["Куда смотреть", "В чём ошибка", "Что сделать"];

export function FixCodeSimulator(props: FixCodeSimulatorProps) {
  const task = FIXCODE_TASKS[props.level.id];
  if (!task) {
    return (
      <p className="rounded-xl border border-border-subtle bg-bg-card p-4 text-sm text-text-secondary">
        Для этого уровня пока нет задачи.
      </p>
    );
  }
  // Новый уровень — свежее состояние редактора, подсказок и результата
  return <TaskView key={task.levelId} task={task} {...props} />;
}

function TaskView({
  task,
  isSolved,
  examMode,
  onStartTimer,
  onSolved,
  onMistake,
}: FixCodeSimulatorProps & { task: FixCodeTask }) {
  const [code, setCode] = useState<CodeState>(
    () => loadDraft(task.levelId) ?? task.starter
  );
  const [tab, setTab] = useState<Tab>(task.editable.html ? "html" : "css");
  const [showBoxes, setShowBoxes] = useState(readBoxesPref);
  const [hintCount, setHintCount] = useState(0);
  const [result, setResult] = useState<Result>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const timerStarted = useRef(false);

  // Черновик сохраняем с небольшой задержкой, чтобы не писать в хранилище на каждый символ
  useEffect(() => {
    const id = window.setTimeout(() => saveDraft(task.levelId, code), 300);
    return () => window.clearTimeout(id);
  }, [code, task.levelId]);

  const startTimerOnce = useCallback(() => {
    if (timerStarted.current) return;
    timerStarted.current = true;
    onStartTimer();
  }, [onStartTimer]);

  const updateCode = (field: Tab, value: string) => {
    startTimerOnce();
    setCode((prev) => ({ ...prev, [field]: value }));
    // Старая причина ошибки относится к прежнему коду — убираем
    setResult((prev) => (prev?.kind === "error" ? null : prev));
  };

  const check = () => {
    startTimerOnce();
    const doc = iframeRef.current?.contentDocument ?? null;
    if (!doc) return;
    // Сцена обновляется эффектом; перед проверкой синхронизируем её с кодом принудительно
    syncScene(doc, { ...code, showBoxes, focus: task.focus });
    const outcome = runChecks(doc, task.checks);
    if (outcome.ok) {
      soundSynth.playSuccess();
      setResult({ kind: "success" });
    } else {
      setResult({ kind: "error", failures: outcome.failures });
      onMistake(outcome.failures[0]);
    }
  };

  const reset = () => {
    clearDraft(task.levelId);
    setCode(task.starter);
    setResult(null);
  };

  const toggleBoxes = () => {
    setShowBoxes((prev) => {
      writeBoxesPref(!prev);
      return !prev;
    });
  };

  const hasCss = task.starter.css.trim() !== "";
  const tabs = useMemo<{ id: Tab; label: string; editable: boolean }[]>(
    () => [
      { id: "html", label: "HTML", editable: task.editable.html },
      ...(hasCss
        ? [{ id: "css" as const, label: "CSS", editable: task.editable.css }]
        : []),
    ],
    [task, hasCss]
  );
  const activeEditable = tab === "html" ? task.editable.html : task.editable.css;
  const hintsLocked = examMode;
  const solved = result?.kind === "success" || isSolved;

  return (
    <section className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* ===== Слева: редактор ===== */}
        <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <div
              role="tablist"
              aria-label="Файлы задачи"
              className="inline-flex items-center gap-1 rounded-lg bg-bg-elevated p-0.5"
            >
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 font-mono text-xs transition-colors",
                    tab === t.id
                      ? "bg-bg-card font-semibold text-text-primary shadow-card"
                      : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  {t.label}
                  {!t.editable && (
                    <span className="ml-1 text-[10px] text-text-faint">
                      · чтение
                    </span>
                  )}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-text-faint">
              Ctrl + Enter: проверить
            </span>
          </div>

          <CodeEditor
            key={tab}
            value={code[tab]}
            onChange={(value) => updateCode(tab, value)}
            language={tab}
            readOnly={!activeEditable}
            onSubmit={check}
            ariaLabel={`Код ${tab === "html" ? "HTML" : "CSS"}`}
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={check}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <Play className="h-3.5 w-3.5" />
              Проверить
            </button>
            <button
              type="button"
              disabled={hintsLocked || hintCount >= task.hints.length}
              onClick={() => setHintCount((n) => Math.min(n + 1, task.hints.length))}
              title={
                hintsLocked
                  ? "В режиме экзамена подсказки отключены"
                  : "Показать следующую подсказку"
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              {hintCount === 0 ? "Подсказка" : "Ещё подсказка"}
              <span className="font-mono text-[10px] text-text-faint">
                {hintCount}/{task.hints.length}
              </span>
            </button>
            <button
              type="button"
              onClick={reset}
              className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-medium text-text-secondary transition-colors hover:border-border-strong hover:text-text-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Сбросить задачу
            </button>
          </div>
        </div>

        {/* ===== Справа: живая сцена ===== */}
        <div className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-bg-card p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-text-primary">
              Живая сцена
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={showBoxes}
              onClick={toggleBoxes}
              className={cn(
                "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors",
                showBoxes
                  ? "border-accent bg-accent/10 text-text-primary"
                  : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary"
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "relative h-3.5 w-6 rounded-full transition-colors",
                  showBoxes ? "bg-accent" : "bg-border-strong"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white transition-all",
                    showBoxes ? "left-3" : "left-0.5"
                  )}
                />
              </span>
              Коробки: родитель / дети
            </button>
          </div>

          <LiveScene
            iframeRef={iframeRef}
            code={code}
            showBoxes={showBoxes}
            focus={task.focus}
          />

          {showBoxes && (
            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-text-secondary">
              <li className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-5 rounded-sm border-2 border-solid"
                  style={{ borderColor: BOX_COLORS.parent }}
                />
                родитель
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-5 rounded-sm border-2 border-dashed"
                  style={{ borderColor: BOX_COLORS.child }}
                />
                прямые дети
              </li>
              <li className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-3 w-5 rounded-sm border border-dotted"
                  style={{ borderColor: BOX_COLORS.grandchild }}
                />
                внуки
              </li>
            </ul>
          )}

          <p className="rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs text-text-primary">
            {task.goal}
          </p>
        </div>
      </div>

      {/* ===== Подсказки ===== */}
      {hintCount > 0 && !solved && (
        <ol
          aria-label="Подсказки"
          className="flex flex-col gap-1.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3"
        >
          {task.hints.slice(0, hintCount).map((hint, i) => (
            <li key={hint} className="text-[13px] leading-snug text-text-primary">
              <span className="mr-1.5 inline-flex items-center gap-1 text-xs font-semibold text-warning">
                <Lightbulb className="h-3.5 w-3.5" />
                {HINT_TITLES[i] ?? "Подсказка"}:
              </span>
              {hint}
            </li>
          ))}
        </ol>
      )}

      {/* ===== Причины ошибки ===== */}
      {result?.kind === "error" && (
        <div
          role="alert"
          className="flex flex-col gap-1.5 rounded-xl border border-error/40 bg-error/[0.06] px-4 py-3"
        >
          <div className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
            <XCircle className="h-4 w-4 text-error" />
            Пока не получилось
          </div>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] leading-snug text-text-primary">
            {result.failures.slice(0, 3).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ===== Успех и разбор ===== */}
      {result?.kind === "success" && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-xl border border-success/50 bg-success/[0.06] px-4 py-3"
        >
          <div className="flex items-center gap-1.5 text-sm font-semibold text-text-primary">
            <CheckCircle2 className="h-4 w-4 text-success" />
            Починено! Почему так работает
          </div>
          <p className="text-[13px] leading-relaxed text-text-primary">
            {task.explanation}
          </p>
          <div>
            <button
              type="button"
              autoFocus
              disabled={isSolved}
              onClick={onSolved}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-success px-4 py-2 text-xs font-semibold text-on-success transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-60"
            >
              Дальше
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
