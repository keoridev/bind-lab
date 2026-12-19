import { useMemo } from "react";
import { cn } from "@/shared/lib";
import { buildFamily, type Relation } from "../model/family";
import { BOX_COLORS } from "../model/scene";

const WORD: Record<Relation, string> = {
  parent: "родитель",
  child: "ребёнок",
  grandchild: "внук",
  deeper: "глубже",
  outside: "снаружи",
};

const BADGE: Record<Relation, string> = {
  parent: "text-white",
  child: "text-white",
  grandchild: "text-white",
  deeper: "bg-bg-elevated text-text-muted",
  outside: "bg-error/15 text-error",
};

const COLOR: Partial<Record<Relation, string>> = {
  parent: BOX_COLORS.parent,
  child: BOX_COLORS.child,
  grandchild: BOX_COLORS.grandchild,
};

/** Живое дерево: слова «родитель / ребёнок / внук» рядом с каждым элементом кода. */
export function FamilyTree({ html, focus }: { html: string; focus: string }) {
  const rows = useMemo(() => buildFamily(html, focus), [html, focus]);
  const hasOutside = rows.some((r) => r.relation === "outside");

  return (
    <div className="rounded-lg border border-border-subtle bg-bg-primary/60 p-2.5">
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
        Кто чей родитель (обновляется при правках)
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-text-muted">В коде пока нет тегов.</p>
      ) : (
        <ul className="flex flex-col gap-0.5 font-mono text-xs">
          {rows.map((r, i) => (
            <li
              key={`${r.label}-${i}`}
              style={{ paddingLeft: r.depth * 16 }}
              className="flex flex-wrap items-center gap-2"
            >
              {r.depth > 0 && <span className="text-text-faint">└</span>}
              <span className={cn("text-text-primary", r.relation === "outside" && "text-error")}>
                &lt;{r.label}&gt;
              </span>
              <span
                style={COLOR[r.relation] ? { backgroundColor: COLOR[r.relation] } : undefined}
                className={cn(
                  "rounded-full px-2 py-px font-sans text-[10px] font-semibold",
                  BADGE[r.relation],
                )}
              >
                {WORD[r.relation]}
              </span>
              {r.note && <span className="font-sans text-[11px] text-error">{r.note}</span>}
            </li>
          ))}
        </ul>
      )}
      {hasOutside && (
        <p className="mt-2 text-[11.5px] leading-snug text-text-secondary">
          Красным помечено то, что лежит <b>снаружи</b> родителя: оно — сосед, а не ребёнок,
          поэтому правила родителя (<code>gap</code>, <code>display: flex</code>) на него не действуют.
        </p>
      )}
    </div>
  );
}
