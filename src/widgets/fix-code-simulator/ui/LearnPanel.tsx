import { useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib";
import { BoxModelLesson } from "./BoxModelLesson";
import { BoxModelMath } from "./BoxModelMath";
import { FlexLesson } from "./FlexLesson";
import { ParentChildPrimer } from "./ParentChildPrimer";

const KEY = "bindlab.fixcode.learn.closed";
type Tab = "family" | "boxmodel" | "box" | "flex";

function readClosed(): boolean {
  try {
    // По умолчанию свёрнута, чтобы редактор был виден сразу
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}

/** Сворачиваемая панель: «Родитель и дети», «Box Model (коробка)», «Box Model: задачки», «Flexbox на карточках». */
export function LearnPanel({ stageLabel }: { stageLabel?: string }) {
  const [open, setOpen] = useState(() => !readClosed());
  const [tab, setTab] = useState<Tab>(() => {
    if (stageLabel?.includes("Box Model")) return "boxmodel";
    if (stageLabel?.includes("Flexbox")) return "flex";
    return "family";
  });

  const toggle = () =>
    setOpen((prev) => {
      try {
        localStorage.setItem(KEY, prev ? "1" : "0");
      } catch {
        /* приватный режим */
      }
      return !prev;
    });

  const tabBtn = (id: Tab, text: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={cn(
        "cursor-pointer border-b-2 px-3 py-2 text-sm font-semibold",
        tab === id
          ? "border-accent-soft text-text-primary"
          : "border-transparent text-text-secondary hover:text-text-primary",
      )}
    >
      {text}
    </button>
  );

  return (
    <div className="rounded-xl border border-border-subtle bg-bg-card">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-[13px] font-semibold text-text-primary"
      >
        <BookOpen className="h-4 w-4 text-accent-soft" />
        Шпаргалка и задачки: родители, Box Model, Flexbox
        <ChevronDown
          className={cn(
            "ml-auto h-4 w-4 text-text-muted transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="border-t border-border-subtle">
          <div className="flex flex-wrap gap-1 px-3 pt-1" role="tablist">
            {tabBtn("family", "Родитель и дети")}
            {tabBtn("boxmodel", "Box Model (коробка)")}
            {tabBtn("box", "Box Model: задачки")}
            {tabBtn("flex", "Flexbox на карточках")}
          </div>
          {tab === "family" && <ParentChildPrimer embedded />}
          {tab === "boxmodel" && <BoxModelLesson />}
          {tab === "box" && <BoxModelMath />}
          {tab === "flex" && <FlexLesson />}
        </div>
      )}
    </div>
  );
}
