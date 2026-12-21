import { useState } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib";
import { BoxModelMath } from "./BoxModelMath";
import { FlexLesson } from "./FlexLesson";
import { ParentChildPrimer } from "./ParentChildPrimer";

const KEY = "bindlab.fixcode.learn.closed";
type Tab = "family" | "box" | "flex";

function readClosed(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/** Сворачиваемая панель: «Родитель и дети», «Box Model: задачки», «Flexbox на карточках». */
export function LearnPanel({ stageLabel }: { stageLabel?: string }) {
  const [open, setOpen] = useState(() => !readClosed());
  const [tab, setTab] = useState<Tab>(() => (stageLabel?.includes("Flexbox") ? "flex" : "family"));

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
        tab === id ? "border-accent text-accent" : "border-transparent text-text-secondary hover:text-text-primary",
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
        <BookOpen className="h-4 w-4 text-accent" />
        Шпаргалка: родители, Box Model и Flexbox
        <ChevronDown className={cn("ml-auto h-4 w-4 text-text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="border-t border-border-subtle">
          <div className="flex gap-1 px-3 pt-1" role="tablist">
            {tabBtn("family", "Родитель и дети")}
            {tabBtn("box", "Box Model: задачки")}
            {tabBtn("flex", "Flexbox на карточках")}
          </div>
          {tab === "family" ? (
            <ParentChildPrimer embedded />
          ) : tab === "box" ? (
            <BoxModelMath />
          ) : (
            <FlexLesson />
          )}
        </div>
      )}
    </div>
  );
}
