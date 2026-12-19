import { useMemo } from "react";
import { AlertTriangle, Box, GitBranch } from "lucide-react";
import { cn } from "@/shared/lib";
import {
  buildDomTree,
  type DomNodeRole,
  type DomTreeNode,
} from "../model/domTree";

interface DomTreeViewProps {
  html: string;
  focus: string;
}

const ROLE_META: Record<
  DomNodeRole,
  { label: string; badgeClass: string; borderClass: string }
> = {
  parent: {
    label: "Родитель",
    badgeClass: "bg-accent/15 text-accent-soft border-accent/40",
    borderClass: "border-accent/50",
  },
  child: {
    label: "Ребёнок",
    badgeClass: "bg-success/15 text-success border-success/40",
    borderClass: "border-success/40",
  },
  grandchild: {
    label: "Внук",
    badgeClass: "bg-surface-hover text-text-secondary border-border-subtle",
    borderClass: "border-border-subtle",
  },
  outside: {
    label: "Снаружи!",
    badgeClass: "bg-warning/15 text-warning border-warning/40",
    borderClass: "border-warning/50",
  },
};

function TreeNodeItem({ node }: { node: DomTreeNode }) {
  const meta = ROLE_META[node.role];

  return (
    <div className="flex flex-col gap-1">
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-bg-card px-2.5 py-1.5 text-xs",
          meta.borderClass
        )}
      >
        <div className="flex min-w-0 items-center gap-1.5 font-mono">
          <span className="font-semibold text-text-primary">
            &lt;{node.tag}
            {node.className ? (
              <span className="font-normal text-text-secondary">
                {" "}
                class=&quot;{node.className}&quot;
              </span>
            ) : null}
            &gt;
          </span>
          {node.textPreview && (
            <span className="truncate font-sans text-[11px] text-text-muted">
              «{node.textPreview}»
            </span>
          )}
        </div>

        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold",
            meta.badgeClass
          )}
        >
          {node.role === "outside" && (
            <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
          )}
          {meta.label}
        </span>
      </div>

      {node.children.length > 0 && (
        <div className="ml-3.5 flex flex-col gap-1 border-l-2 border-border-subtle pl-3">
          {node.children.map((child) => (
            <TreeNodeItem key={child.id} node={child} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Живое дерево HTML-кода: наглядно показывает, какой div — родитель, кто внутри него, а кто вывалился наружу. */
export function DomTreeView({ html, focus }: DomTreeViewProps) {
  const nodes = useMemo(() => buildDomTree(html, focus), [html, focus]);
  const hasOutside = nodes.some((n) => n.role === "outside");

  return (
    <div className="flex h-full flex-col justify-between gap-3 overflow-y-auto bg-bg-primary p-3">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-[11px] text-text-muted">
          <span className="inline-flex items-center gap-1.5 font-medium text-text-secondary">
            <GitBranch className="h-3.5 w-3.5" />
            Вложенность твоего HTML прямо сейчас
          </span>
          {hasOutside && (
            <span className="font-medium text-warning">
              Есть блок снаружи родителя
            </span>
          )}
        </div>

        {nodes.length === 0 ? (
          <div className="rounded-lg border border-border-subtle bg-bg-card p-3 text-xs text-text-muted">
            Пока нет HTML-элементов для отображения.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {nodes.map((node) => (
              <TreeNodeItem key={node.id} node={node} />
            ))}
          </div>
        )}
      </div>

      {/* Короткая шпаргалка «Матрёшка»: как не путать родительский и дочерний div */}
      <div className="rounded-lg border border-border-subtle bg-bg-card p-2.5 text-[11.5px] leading-snug text-text-secondary">
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-text-primary">
          <Box className="h-3.5 w-3.5 text-text-muted" />
          <span>Как не путать родителя и ребёнка (правило матрёшки)</span>
        </div>
        <ul className="flex flex-col gap-1 text-[11px]">
          <li>
            <strong className="text-text-primary">Родитель</strong> — внешняя
            коробка: открывается <code className="font-mono">&lt;div&gt;</code>{" "}
            раньше, закрывается <code className="font-mono">&lt;/div&gt;</code>{" "}
            позже.
          </li>
          <li>
            <strong className="text-text-primary">Ребёнок</strong> — лежит{" "}
            <em>внутри</em> между тегами родителя. Свойства{" "}
            <code className="font-mono">flex</code> и{" "}
            <code className="font-mono">gap</code> у родителя двигают только
            прямых детей.
          </li>
          <li>
            <strong className="text-text-primary">Соседи</strong> — на одном
            уровне: первый блок закрыл свой{" "}
            <code className="font-mono">&lt;/div&gt;</code> до начала второго.
          </li>
        </ul>
      </div>
    </div>
  );
}
