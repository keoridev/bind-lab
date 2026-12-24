import { useState, type FormEvent } from "react";
import { Check, Lightbulb, X } from "lucide-react";
import { cn, profileKey } from "@/shared/lib";
import {
  BOX_TASKS,
  isCorrect,
  parseAnswer,
  type BoxTask,
  taskCss,
  taskSolution,
} from "../model/boxMath";

const SOLVED_KEY = profileKey("bindlab-boxmath-solved");

const COLORS = {
  margin: "#f59e0b",
  border: "#eab308",
  padding: "#22c55e",
  content: "#3b82f6",
};

function readSolved(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SOLVED_KEY) ?? "[]") as unknown;
    return Array.isArray(raw)
      ? raw.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function writeSolved(ids: string[]) {
  try {
    localStorage.setItem(SOLVED_KEY, JSON.stringify(ids));
  } catch {
    /* приватный режим */
  }
}

/** Схема коробки: слои подписаны числами из условия, итог — не подсказываем. */
function BoxDiagram({ task }: { task: BoxTask }) {
  const b = task.box;
  const p = b.padding;
  const padLabel = p.top === p.left ? `${p.top}` : `${p.top} / ${p.left}`;
  const contentLabel =
    task.ask === "needWidth"
      ? "width = ?"
      : task.ask === "content"
        ? "текст = ?"
        : task.ask === "totalHeight"
          ? `height ${b.size}`
          : b.sizing === "border-box"
            ? "текст"
            : `width ${b.size}`;

  const layer = (color: string, dashed = false) => ({
    border: `2px ${dashed ? "dashed" : "solid"} ${color}`,
    backgroundColor: `color-mix(in oklab, ${color} 12%, transparent)`,
  });

  const inner = (
    <div className="relative rounded-md p-5 pt-7" style={layer(COLORS.padding)}>
      <span
        className="absolute left-2 top-1 font-mono text-xs font-bold"
        style={{ color: "var(--bl-text-primary)" }}
      >
        padding {padLabel}
      </span>
      <div
        className="flex min-w-[120px] items-center justify-center rounded px-3 py-3 font-mono text-sm font-bold text-text-primary"
        style={layer(COLORS.content)}
      >
        {contentLabel}
      </div>
    </div>
  );

  const bordered = b.border ? (
    <div
      className="relative rounded-lg p-2 pt-6"
      style={{
        border: `${Math.min(6, b.border + 2)}px solid ${COLORS.border}`,
      }}
    >
      <span
        className="absolute left-2 top-0.5 font-mono text-xs font-bold"
        style={{ color: "var(--bl-text-primary)" }}
      >
        border {b.border}
      </span>
      {inner}
    </div>
  ) : (
    inner
  );

  return (
    <div className="flex min-h-[220px] items-center justify-center rounded-xl border border-border-subtle bg-bg-primary/40 p-4">
      {b.margin ? (
        <div
          className="relative rounded-xl p-4 pt-7"
          style={layer(COLORS.margin, true)}
        >
          <span
            className="absolute left-2 top-1 font-mono text-xs font-bold"
            style={{ color: "var(--bl-text-primary)" }}
          >
            margin {b.margin}
          </span>
          {bordered}
        </div>
      ) : (
        bordered
      )}
    </div>
  );
}

/** Задачки по Box Model: считаем размеры карточки, как примеры по математике. */
export function BoxModelMath() {
  const [solved, setSolved] = useState<string[]>(readSolved);
  const [idx, setIdx] = useState(() => {
    const first = BOX_TASKS.findIndex((t) => !readSolved().includes(t.id));
    return first === -1 ? 0 : first;
  });
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<"idle" | "ok" | "wrong">("idle");

  const task = BOX_TASKS[idx];
  const isSolved = solved.includes(task.id);

  const goTo = (next: number) => {
    setIdx(next);
    setAnswer("");
    setStatus("idle");
  };

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (parseAnswer(answer) === null) {
      setStatus("wrong");
      return;
    }
    if (isCorrect(task, answer)) {
      setStatus("ok");
      if (!solved.includes(task.id)) {
        const next = [...solved, task.id];
        setSolved(next);
        writeSolved(next);
      }
    } else {
      setStatus("wrong");
    }
  };

  const showSolution = status === "ok" || (isSolved && status === "idle");

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Задачи по порядку: от простой к сложной */}
      <div
        className="flex flex-wrap gap-1.5"
        role="tablist"
        aria-label="Задачи"
      >
        {BOX_TASKS.map((t, i) => {
          const done = solved.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={i === idx}
              onClick={() => goTo(i)}
              className={cn(
                "inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-1 rounded-full border px-3 text-sm font-semibold transition-colors",
                i === idx
                  ? "border-accent bg-accent text-white"
                  : done
                    ? "border-success/50 bg-success/10 text-success"
                    : "border-border-subtle bg-bg-elevated text-text-secondary hover:text-text-primary",
              )}
            >
              {done && i !== idx ? <Check className="h-3.5 w-3.5" /> : null}
              {i + 1}
            </button>
          );
        })}
        <span className="ml-auto self-center text-sm text-text-muted">
          Решено {solved.length} из {BOX_TASKS.length}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <BoxDiagram task={task} />

        <div className="flex flex-col gap-3">
          <div>
            <div className="text-sm font-semibold text-text-muted">
              Задача {idx + 1} · {task.title}
            </div>
            <h3 className="mt-0.5 text-lg font-bold leading-snug text-text-primary">
              {task.question}
            </h3>
          </div>

          <pre className="rounded-lg bg-bg-primary px-4 py-3 font-mono text-sm leading-relaxed text-text-primary">
            {taskCss(task)}
          </pre>

          <form onSubmit={check} className="flex flex-wrap gap-2">
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={answer}
              onChange={(e) => {
                setAnswer(e.target.value);
                if (status === "wrong") setStatus("idle");
              }}
              placeholder="Ответ в px"
              aria-label="Ответ в пикселях"
              className={cn(
                "h-12 w-32 min-w-0 flex-1 rounded-xl border-2 bg-bg-elevated px-4 font-mono text-xl font-bold text-text-primary focus:outline-none",
                status === "wrong"
                  ? "border-error"
                  : status === "ok"
                    ? "border-success"
                    : "border-border-subtle focus:border-accent",
              )}
            />
            <button
              type="submit"
              className="h-12 shrink-0 cursor-pointer rounded-xl bg-accent px-5 text-base font-bold text-white hover:bg-accent-hover"
            >
              Проверить
            </button>
          </form>

          {status === "wrong" && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-base text-text-primary"
            >
              <X className="mt-0.5 h-5 w-5 shrink-0 text-error" />
              <span>
                {parseAnswer(answer) === null
                  ? "Напиши число, например 120."
                  : `Пока нет. ${task.hint}`}
              </span>
            </div>
          )}

          {showSolution && (
            <div
              role="status"
              className="flex flex-col gap-1 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-base text-text-primary"
            >
              <span className="inline-flex items-center gap-1.5 font-bold text-success">
                <Check className="h-5 w-5" />{" "}
                {status === "ok" ? "Верно!" : "Уже решено"}
              </span>
              <span className="font-mono text-sm">{taskSolution(task)}</span>
            </div>
          )}

          {status === "idle" && !isSolved && (
            <p className="flex items-start gap-2 text-sm text-text-muted">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" />
              Ширина карточки = width + padding слева и справа + рамка слева и
              справа.
            </p>
          )}

          <div className="mt-auto flex justify-between gap-2">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => goTo(idx - 1)}
              className="cursor-pointer rounded-lg border border-border-subtle px-4 py-2 text-sm font-semibold text-text-secondary hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Назад
            </button>
            <button
              type="button"
              disabled={idx === BOX_TASKS.length - 1}
              onClick={() => goTo(idx + 1)}
              className={cn(
                "cursor-pointer rounded-lg px-4 py-2 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40",
                showSolution
                  ? "bg-accent text-white hover:bg-accent-hover"
                  : "border border-border-subtle text-text-secondary hover:text-text-primary",
              )}
            >
              Дальше →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
