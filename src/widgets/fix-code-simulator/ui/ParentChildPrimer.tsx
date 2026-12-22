import { useState } from "react";
import { ChevronDown, Users } from "lucide-react";
import { cn } from "@/shared/lib";
import { BOX_COLORS } from "../model/scene";

const KEY = "bindlab.fixcode.primer.closed";

function readClosed(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Короткое объяснение «родитель / ребёнок / внук» — раскрыто, пока ученик не свернёт. */
export function ParentChildPrimer({ embedded = false }: { embedded?: boolean }) {
  const [open, setOpen] = useState(() => embedded || !readClosed());

  const toggle = () => {
    setOpen((prev) => {
      try {
        localStorage.setItem(KEY, prev ? "1" : "0");
      } catch {
        /* приватный режим */
      }
      return !prev;
    });
  };

  const chip = (color: string, text: string) => (
    <span className="rounded-full px-2 py-px text-[10px] font-semibold text-white" style={{ backgroundColor: color }}>
      {text}
    </span>
  );

  return (
    <div className={embedded ? "" : "rounded-xl border border-border-subtle bg-bg-card"}>
      {!embedded && (
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-[13px] font-semibold text-text-primary"
      >
        <Users className="h-4 w-4 text-accent-soft" />
        Что такое родитель, ребёнок и внук?
        <ChevronDown className={cn("ml-auto h-4 w-4 text-text-muted transition-transform", open && "rotate-180")} />
      </button>
      )}

      {open && (
        <div className={cn("grid grid-cols-1 gap-4 px-4 py-3 md:grid-cols-2", !embedded && "border-t border-border-subtle")}>
          <pre className="overflow-x-auto rounded-lg bg-bg-primary/70 p-3 font-mono text-[12.5px] leading-relaxed text-text-primary">
{`<div class="card">      `}{chip(BOX_COLORS.parent, "родитель")}{`
  <h3>Кофе</h3>        `}{chip(BOX_COLORS.child, "ребёнок")}{`
  <p>
    <b>250 г</b>       `}{chip(BOX_COLORS.grandchild, "внук")}{`
  </p>                 `}{chip(BOX_COLORS.child, "ребёнок")}{`
</div>`}
          </pre>
          <ul className="flex flex-col gap-1.5 text-[13px] leading-snug text-text-secondary">
            <li>
              <b className="text-text-primary">Родитель</b> — тег, внутри которого лежат другие теги: всё между
              его <code>&lt;div&gt;</code> и <code>&lt;/div&gt;</code>.
            </li>
            <li>
              <b className="text-text-primary">Ребёнок</b> — тег, который лежит <i>прямо</i> внутри родителя.
            </li>
            <li>
              <b className="text-text-primary">Внук</b> — тег внутри ребёнка. Родитель раскладывает только
              детей, внуков — нет.
            </li>
            <li>
              Если <code>&lt;/div&gt;</code> стоит слишком рано, всё, что ниже, остаётся <b>снаружи</b> и
              становится соседом, а не ребёнком.
            </li>
            <li className="text-text-muted">
              Включи «Коробки» справа — цвет рамок совпадает с этими ярлыками.
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
