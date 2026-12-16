import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bluetooth,
  Clock,
  File,
  FileText,
  Folder,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Monitor,
  Search,
  Star,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/shared/lib";
import { appKind } from "../lib/appKinds";
import type { OSWindow } from "../lib/windowModel";

const SIDEBAR_BTN = "flex items-center gap-2 rounded-md px-2 py-1 text-[11px] text-text-primary";

/** Детерминированные «даты» и размеры, чтобы файлы выглядели настоящими. */
function fakeMeta(name: string, idx: number) {
  const size = ((name.length * 37 + idx * 91) % 900) + 40;
  const day = ((name.length + idx * 3) % 27) + 1;
  return { date: `${String(day).padStart(2, "0")}.12.2026 1${idx % 10}:${String((name.length * 7) % 60).padStart(2, "0")}`, size: `${size} КБ` };
}

function ExplorerApp({ win }: { win: OSWindow }) {
  return (
    <div className="flex h-full min-h-0 flex-col text-text-primary">
      <div className="flex items-center gap-1.5 border-b border-border-subtle px-2 py-1.5">
        {[ArrowLeft, ArrowRight, ArrowUp].map((Icon, i) => (
          <span key={i} className="flex h-6 w-6 items-center justify-center rounded text-text-muted">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        ))}
        <div className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-border-subtle bg-bg-primary px-2 text-[11px]">
          <Monitor className="h-3 w-3 text-text-muted" aria-hidden="true" />
          <span className="truncate text-text-secondary">Этот компьютер › Student › {win.title}</span>
        </div>
        <div className="hidden h-7 w-32 items-center gap-1.5 rounded-md border border-border-subtle bg-bg-primary px-2 text-[11px] text-text-muted sm:flex">
          <Search className="h-3 w-3" aria-hidden="true" />
          Поиск
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Навигация" className="hidden w-36 shrink-0 flex-col gap-0.5 border-r border-border-subtle p-1.5 sm:flex">
          <span className={cn(SIDEBAR_BTN, "text-text-muted")}><Star className="h-3 w-3 text-amber-300" />Быстрый доступ</span>
          {[
            [Monitor, "Рабочий стол"],
            [Folder, "Загрузки"],
            [FileText, "Документы"],
            [ImageIcon, "Изображения"],
          ].map(([Icon, label]) => {
            const I = Icon as LucideIcon;
            return (
              <span key={label as string} className={cn(SIDEBAR_BTN, win.title === label && "bg-text-primary/10")}>
                <I className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                {label as string}
              </span>
            );
          })}
          <span className={cn(SIDEBAR_BTN, "mt-1 text-text-muted")}><HardDrive className="h-3 w-3" />Этот компьютер</span>
          <span className={SIDEBAR_BTN}><HardDrive className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />Локальный диск (C:)</span>
        </nav>
        <div className="min-w-0 flex-1 overflow-auto">
          <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 border-b border-border-subtle px-3 py-1 text-[10.5px] text-text-muted sm:grid-cols-[1fr_130px_70px]">
            <span>Имя</span>
            <span className="hidden sm:block">Дата изменения</span>
            <span className="hidden text-right sm:block">Размер</span>
          </div>
          {win.content.map((name, idx) => {
            const isFolder = !name.includes(".");
            const { date, size } = fakeMeta(name, idx);
            return (
              <div key={name} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 px-3 py-1.5 text-[11.5px] hover:bg-text-primary/5 sm:grid-cols-[1fr_130px_70px]">
                <span className="flex min-w-0 items-center gap-2">
                  {isFolder ? (
                    <Folder className="h-4 w-4 shrink-0 fill-amber-300/70 text-amber-300" aria-hidden="true" />
                  ) : (
                    <File className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                  )}
                  <span className="truncate">{name}</span>
                </span>
                <span className="hidden text-[10.5px] text-text-muted sm:block">{date}</span>
                <span className="hidden text-right text-[10.5px] text-text-muted sm:block">{isFolder ? "" : size}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="border-t border-border-subtle px-3 py-1 text-[10.5px] text-text-muted">Элементов: {win.content.length}</div>
    </div>
  );
}

const SETTINGS_NAV: [LucideIcon, string][] = [
  [Monitor, "Система"],
  [Bluetooth, "Bluetooth и устройства"],
  [Globe, "Сеть и интернет"],
  [Clock, "Язык и время"],
];

function SettingsApp({ win }: { win: OSWindow }) {
  return (
    <div className="flex h-full min-h-0 text-text-primary">
      <nav aria-label="Разделы" className="hidden w-44 shrink-0 flex-col gap-0.5 border-r border-border-subtle p-2 sm:flex">
        <div className="mb-2 flex items-center gap-2 px-1">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white">S</span>
          <span className="text-[11px] leading-tight">
            Student
            <span className="block text-[10px] text-text-muted">Локальная учётная запись</span>
          </span>
        </div>
        {SETTINGS_NAV.map(([Icon, label], i) => (
          <span key={label} className={cn(SIDEBAR_BTN, i === 0 && "bg-text-primary/10")}>
            <Icon className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            {label}
          </span>
        ))}
      </nav>
      <div className="min-w-0 flex-1 overflow-auto p-3">
        <h4 className="mb-2.5 text-base font-semibold">Система</h4>
        <div className="space-y-1.5">
          {(win.content.length ? win.content : ["Экран", "Звук", "Питание"]).map((row) => (
            <div key={row} className="flex items-center justify-between rounded-lg border border-border-subtle bg-bg-primary px-3 py-2 text-[11.5px]">
              {row}
              <span className="text-text-muted">›</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TerminalApp({ win }: { win: OSWindow }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = window.setInterval(() => setOn((v) => !v), 530);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="h-full bg-[#0c0c0c] p-2.5 font-mono text-[11.5px] leading-relaxed text-[#cccccc]">
      {win.content.map((line) => (
        <div key={line}>{line.replace(/ _$/, "")}</div>
      ))}
      <div>
        C:\Users\Student&gt;
        <span className={cn("ml-0.5 inline-block h-3.5 w-1.5 translate-y-0.5 bg-[#cccccc]", !on && "opacity-0")} />
      </div>
    </div>
  );
}

function NotepadApp({ win }: { win: OSWindow }) {
  return (
    <div className="flex h-full min-h-0 flex-col text-text-primary">
      <div className="flex gap-3 border-b border-border-subtle px-2.5 py-1 text-[11px] text-text-secondary">
        <span>Файл</span>
        <span>Правка</span>
        <span>Просмотр</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto bg-bg-primary px-2.5 py-2 font-mono text-[12px] leading-relaxed">
        {win.content.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
      <div className="flex justify-between border-t border-border-subtle px-2.5 py-0.5 text-[10px] text-text-muted">
        <span>Стр 1, стлб {(win.content[0]?.length ?? 0) + 1}</span>
        <span>UTF-8</span>
      </div>
    </div>
  );
}

const CALC_KEYS = ["%", "CE", "C", "⌫", "7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "±", "0", ",", "+"];

function CalcApp() {
  return (
    <div className="flex h-full flex-col gap-1.5 p-2 text-text-primary">
      <div className="flex flex-1 flex-col items-end justify-end px-2 pb-1">
        <span className="text-[10.5px] text-text-muted">7 + 5 =</span>
        <span className="text-3xl font-semibold leading-none">12</span>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {CALC_KEYS.map((k) => (
          <span
            key={k}
            className={cn(
              "flex h-8 items-center justify-center rounded-md text-xs",
              /\d/.test(k) ? "bg-bg-primary font-semibold" : "bg-text-primary/10"
            )}
          >
            {k}
          </span>
        ))}
        <span className="col-span-4 flex h-8 items-center justify-center rounded-md bg-accent text-sm font-semibold text-white">=</span>
      </div>
    </div>
  );
}

const PROCESSES: [string, number, number][] = [
  ["Игра (Не отвечает)", 98, 612],
  ["BindLab", 14, 240],
  ["Проводник", 2, 58],
  ["Диспетчер задач", 3, 41],
  ["Служба печати", 0, 12],
];

function TaskManagerApp({ win }: { win: OSWindow }) {
  return (
    <div className="h-full overflow-auto text-text-primary">
      <div className="flex gap-4 border-b border-border-subtle px-3 py-1.5 text-[11px]">
        <span className="border-b-2 border-accent pb-0.5 font-semibold">Процессы</span>
        <span className="text-text-muted">Производительность</span>
        <span className="text-text-muted">Автозагрузка</span>
      </div>
      <div className="grid grid-cols-[1fr_60px_70px] gap-x-2 px-3 py-1 text-[10.5px] text-text-muted">
        <span>Имя</span>
        <span className="text-right">ЦП</span>
        <span className="text-right">Память</span>
      </div>
      {PROCESSES.map(([name, cpu, mem]) => {
        const frozen = name.includes("Не отвечает");
        return (
          <div
            key={name}
            className={cn(
              "grid grid-cols-[1fr_60px_70px] gap-x-2 px-3 py-1.5 text-[11.5px]",
              frozen ? "bg-error/10 text-error" : "hover:bg-text-primary/5"
            )}
          >
            <span className="truncate">{name}</span>
            <span className="text-right font-mono">{cpu}%</span>
            <span className="text-right font-mono">{mem} МБ</span>
          </div>
        );
      })}
      <p className="px-3 pt-2 text-[10.5px] text-text-muted">{win.content.join(" · ")}</p>
    </div>
  );
}

const PAINT_COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#8b5cf6", "#111827", "#f9fafb"];

function PaintApp() {
  return (
    <div className="flex h-full min-h-0 flex-col text-text-primary">
      <div className="flex items-center gap-2 border-b border-border-subtle px-2.5 py-1.5 text-[11px] text-text-secondary">
        <span>Кисти</span>
        <span className="h-4 w-px bg-border-subtle" />
        {PAINT_COLORS.map((c) => (
          <span key={c} className="h-4 w-4 rounded-full border border-border-strong" style={{ background: c }} />
        ))}
      </div>
      <div className="min-h-0 flex-1 bg-bg-elevated p-3">
        <div className="h-full rounded-sm bg-white shadow-sm" />
      </div>
    </div>
  );
}

/** Содержимое окна по виду приложения. */
export function AppContent({ win }: { win: OSWindow }) {
  switch (appKind(win.id)) {
    case "explorer":
      return <ExplorerApp win={win} />;
    case "settings":
      return <SettingsApp win={win} />;
    case "terminal":
      return <TerminalApp win={win} />;
    case "notepad":
      return <NotepadApp win={win} />;
    case "calc":
      return <CalcApp />;
    case "taskmgr":
      return <TaskManagerApp win={win} />;
    case "paint":
      return <PaintApp />;
    default:
      return (
        <div className="space-y-1 p-3 text-xs text-text-secondary">
          {win.content.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      );
  }
}
