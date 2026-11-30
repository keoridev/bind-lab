import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  Crosshair,
  ExternalLink,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
  Mouse,
  X,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn } from "@/shared/lib";

interface MouseSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  onStartTimer: () => void;
  onSolved: () => void;
}

type MousePart = "lmb" | "rmb" | "wheel" | null;

const TARGET_POSITIONS = [
  { x: 18, y: 24, size: 54 },
  { x: 68, y: 22, size: 42 },
  { x: 42, y: 62, size: 34 },
  { x: 78, y: 66, size: 26 },
  { x: 24, y: 70, size: 22 },
];

interface SortFile {
  id: string;
  name: string;
  ext: "png" | "pdf" | "zip";
}

const INITIAL_SORT_FILES: SortFile[] = [
  { id: "f1", name: "poster.png", ext: "png" },
  { id: "f2", name: "lesson.pdf", ext: "pdf" },
  { id: "f3", name: "backup.zip", ext: "zip" },
  { id: "f4", name: "avatar.png", ext: "png" },
  { id: "f5", name: "report.pdf", ext: "pdf" },
  { id: "f6", name: "project.zip", ext: "zip" },
];

const BG_LINKS = [
  { id: "l1", title: "Документация по HTML" },
  { id: "l2", title: "Шпаргалка по CSS" },
  { id: "l3", title: "Примеры JavaScript" },
];

export function MouseSimulator({
  level,
  isSolved,
  onStartTimer,
  onSolved,
}: MouseSimulatorProps) {
  const [hintText, setHintText] = useState("Полигон активен");
  const [activePart, setActivePart] = useState<MousePart>(null);
  const partTimerRef = useRef<number | null>(null);

  // ms1: Одиночный клик
  const [targetIdx, setTargetIdx] = useState(0);

  // ms2: Двойной клик
  const [folderSelected, setFolderSelected] = useState(false);
  const [folderOpened, setFolderOpened] = useState(false);

  // ms3: Слово (2x) + Абзац (3x)
  const [ms3WordDone, setMs3WordDone] = useState(false);
  const [ms3ParaDone, setMs3ParaDone] = useState(false);

  // ms4: Протягивание с зажатой ЛКМ
  const [ms4SelectedText, setMs4SelectedText] = useState("");

  // ms5: Контекстное меню ПКМ
  const [ctxMenuPos, setCtxMenuPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [ms5ActionDone, setMs5ActionDone] = useState<string | null>(null);

  // ms6: Прокрутка колёсиком вниз + кнопка
  const [ms6ReachedBottom, setMs6ReachedBottom] = useState(false);

  // ms7: СКМ по 3 ссылкам
  const [openedLinks, setOpenedLinks] = useState<string[]>([]);

  // ms8: СКМ закрытие 3 вкладок
  const [adTabs, setAdTabs] = useState<string[]>([
    "Реклама 1",
    "Реклама 2",
    "Реклама 3",
  ]);

  // ms9: Масштабирование Ctrl + Колёсико
  const [zoom, setZoom] = useState(65);
  const zoomBoxRef = useRef<HTMLDivElement | null>(null);

  // ms10: Drag & Drop сортировка в 3 папки
  const [remainingFiles, setRemainingFiles] =
    useState<SortFile[]>(INITIAL_SORT_FILES);
  const [dragOverFolder, setDragOverFolder] = useState<
    "png" | "pdf" | "zip" | null
  >(null);
  const [sortedCounts, setSortedCounts] = useState({ png: 0, pdf: 0, zip: 0 });

  const pulseMousePart = (part: MousePart) => {
    setActivePart(part);
    if (partTimerRef.current !== null) {
      window.clearTimeout(partTimerRef.current);
    }
    partTimerRef.current = window.setTimeout(() => {
      setActivePart(null);
    }, 360);
  };

  // Глобальная подсветка SVG-схемы мыши
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) pulseMousePart("lmb");
      else if (e.button === 1) pulseMousePart("wheel");
      else if (e.button === 2) pulseMousePart("rmb");
    };
    const handleWheel = () => {
      pulseMousePart("wheel");
    };
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => {
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("wheel", handleWheel);
      if (partTimerRef.current !== null) {
        window.clearTimeout(partTimerRef.current);
      }
    };
  }, []);

  // Сброс состояний при смене уровня
  useEffect(() => {
    setHintText("Полигон активен");
    setTargetIdx(0);
    setFolderSelected(false);
    setFolderOpened(false);
    setMs3WordDone(false);
    setMs3ParaDone(false);
    setMs4SelectedText("");
    setCtxMenuPos(null);
    setMs5ActionDone(null);
    setMs6ReachedBottom(false);
    setOpenedLinks([]);
    setAdTabs(["Реклама 1", "Реклама 2", "Реклама 3"]);
    setZoom(65);
    setRemainingFiles(INITIAL_SORT_FILES);
    setDragOverFolder(null);
    setSortedCounts({ png: 0, pdf: 0, zip: 0 });
  }, [level.id]);

  // Обработка Ctrl + Колёсико для ms9
  useEffect(() => {
    if (level.id !== "ms9") return;
    const el = zoomBoxRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      onStartTimer();
      pulseMousePart("wheel");
      const delta = e.deltaY < 0 ? 15 : -15;
      setZoom((prev) => {
        const next = Math.max(50, Math.min(200, prev + delta));
        setHintText(`Масштаб: ${next}%`);
        return next;
      });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [level.id, onStartTimer]);

  return (
    <section className="flex flex-col gap-3">
      {/* Интерактивная SVG-схема мыши + объяснение кнопок */}
      <div className="grid grid-cols-1 items-center gap-3 rounded-[14px] border border-[#27272A] bg-[#18181B] px-4 py-3 md:grid-cols-[110px_1fr]">
        <div className="flex items-center justify-center">
          <svg
            viewBox="0 0 90 120"
            className="h-24 w-20 select-none"
            aria-label="Схема компьютерной мыши"
          >
            {/* Корпус мыши */}
            <rect
              x="10"
              y="6"
              width="70"
              height="108"
              rx="34"
              fill="#111114"
              stroke="#3F3F46"
              strokeWidth="2.5"
            />
            {/* ЛКМ */}
            <path
              d="M 45 7 L 45 50 L 11 50 L 11 40 C 11 20 24 7 45 7 Z"
              fill={
                activePart === "lmb" ? "rgba(99,102,241,0.55)" : "#1E1E24"
              }
              stroke={activePart === "lmb" ? "#818CF8" : "#3F3F46"}
              strokeWidth="1.5"
            />
            {/* ПКМ */}
            <path
              d="M 45 7 L 45 50 L 79 50 L 79 40 C 79 20 66 7 45 7 Z"
              fill={
                activePart === "rmb" ? "rgba(16,185,129,0.55)" : "#1E1E24"
              }
              stroke={activePart === "rmb" ? "#34D399" : "#3F3F46"}
              strokeWidth="1.5"
            />
            {/* Колёсико (СКМ) */}
            <rect
              x="39"
              y="18"
              width="12"
              height="24"
              rx="6"
              fill={activePart === "wheel" ? "#F59E0B" : "#27272A"}
              stroke={activePart === "wheel" ? "#FCD34D" : "#52525B"}
              strokeWidth="1.5"
            />
            <text
              x="26"
              y="39"
              textAnchor="middle"
              fill="#FAFAFA"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              ЛКМ
            </text>
            <text
              x="64"
              y="39"
              textAnchor="middle"
              fill="#FAFAFA"
              fontSize="8.5"
              fontFamily="JetBrains Mono, monospace"
            >
              ПКМ
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div
            className={cn(
              "rounded-lg border px-3 py-2 text-xs transition-colors",
              activePart === "lmb"
                ? "border-[#6366F1] bg-[#6366F1]/15 text-[#FAFAFA]"
                : "border-[#27272A] bg-[#09090B] text-[#A1A1AA]"
            )}
          >
            <div className="font-semibold text-[#FAFAFA]">
              ЛКМ (Левая кнопка)
            </div>
            <p className="mt-0.5 text-[11px] leading-snug">
              Выбор, открытие (2x ЛКМ), выделение текста протягиванием (ЛКМ +
              тянуть).
            </p>
          </div>

          <div
            className={cn(
              "rounded-lg border px-3 py-2 text-xs transition-colors",
              activePart === "rmb"
                ? "border-[#10B981] bg-[#10B981]/15 text-[#FAFAFA]"
                : "border-[#27272A] bg-[#09090B] text-[#A1A1AA]"
            )}
          >
            <div className="font-semibold text-[#FAFAFA]">
              ПКМ (Правая кнопка)
            </div>
            <p className="mt-0.5 text-[11px] leading-snug">
              Вызов контекстного меню действий: «Что можно сделать с этим
              объектом?».
            </p>
          </div>

          <div
            className={cn(
              "rounded-lg border px-3 py-2 text-xs transition-colors",
              activePart === "wheel"
                ? "border-amber-400 bg-amber-500/15 text-[#FAFAFA]"
                : "border-[#27272A] bg-[#09090B] text-[#A1A1AA]"
            )}
          >
            <div className="font-semibold text-[#FAFAFA]">
              Колёсико (СКМ)
            </div>
            <p className="mt-0.5 text-[11px] leading-snug">
              Прокрутка, открытие и закрытие вкладок кликом колёсика, масштаб
              (Ctrl + Колёсико).
            </p>
          </div>
        </div>
      </div>

      {/* Интерактивный полигон */}
      <div className="flex flex-col overflow-hidden rounded-[14px] border border-[#27272A] bg-[#18181B]">
        <div className="flex items-center justify-between border-b border-[#27272A] bg-[#111114] px-4 py-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#FAFAFA]">
            <Mouse className="h-4 w-4 text-[#6366F1]" />
            <span>Полигон для тренировки мыши</span>
          </div>
          <span className="font-mono text-xs text-[#A1A1AA]">{hintText}</span>
        </div>

        <div className="min-h-[250px] bg-[#09090B] p-4">
          {/* ms1: Одиночный клик ЛКМ */}
          {level.id === "ms1" && (
            <div className="relative h-[220px] w-full overflow-hidden rounded-xl border border-[#27272A] bg-[#111114]">
              <div className="absolute left-3 top-2.5 font-mono text-xs text-[#A1A1AA]">
                Попаданий: {targetIdx} / {TARGET_POSITIONS.length}
              </div>

              {targetIdx < TARGET_POSITIONS.length && (
                <button
                  type="button"
                  onClick={() => {
                    onStartTimer();
                    const next = targetIdx + 1;
                    setTargetIdx(next);
                    setHintText(`Цель ${next} из ${TARGET_POSITIONS.length}`);
                    if (next >= TARGET_POSITIONS.length && !isSolved) {
                      onSolved();
                    }
                  }}
                  style={{
                    left: `${TARGET_POSITIONS[targetIdx].x}%`,
                    top: `${TARGET_POSITIONS[targetIdx].y}%`,
                    width: TARGET_POSITIONS[targetIdx].size,
                    height: TARGET_POSITIONS[targetIdx].size,
                  }}
                  className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#6366F1] bg-[#6366F1]/25 text-[#FAFAFA] shadow-[0_0_20px_rgba(99,102,241,0.45)] transition-transform hover:scale-105 active:scale-95"
                >
                  <Crosshair className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {/* ms2: Двойной клик по папке */}
          {level.id === "ms2" && (
            <div className="flex h-[220px] flex-col items-center justify-center gap-4 rounded-xl border border-[#27272A] bg-[#111114]">
              <button
                type="button"
                onClick={() => {
                  onStartTimer();
                  setFolderSelected(true);
                  setHintText(
                    "Папка выделена — сделайте быстрый двойной клик!"
                  );
                }}
                onDoubleClick={() => {
                  onStartTimer();
                  setFolderOpened(true);
                  setHintText("Папка открыта!");
                  if (!isSolved) onSolved();
                }}
                className={cn(
                  "flex flex-col items-center gap-2 rounded-xl border px-6 py-4 transition-colors",
                  folderOpened
                    ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                    : folderSelected
                      ? "border-[#6366F1] bg-[#6366F1]/15 text-[#FAFAFA]"
                      : "border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:border-[#3F3F46]"
                )}
              >
                {folderOpened ? (
                  <FolderOpen className="h-10 w-10 text-[#10B981]" />
                ) : (
                  <Folder className="h-10 w-10 text-amber-300" />
                )}
                <span className="text-sm font-medium">Проекты</span>
              </button>
            </div>
          )}

          {/* ms3: Выделение слова (2x ЛКМ) и абзаца (3x ЛКМ) */}
          {level.id === "ms3" && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#27272A] bg-[#111114] p-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={cn(
                    "rounded-md border px-2.5 py-1 font-medium",
                    ms3WordDone
                      ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                      : "border-[#6366F1]/50 bg-[#6366F1]/15 text-[#C7D2FE]"
                  )}
                >
                  Шаг 1: 2x ЛКМ по слову «алгоритм» {ms3WordDone ? "(Готово)" : ""}
                </span>
                <span
                  className={cn(
                    "rounded-md border px-2.5 py-1 font-medium",
                    ms3ParaDone
                      ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]"
                      : ms3WordDone
                        ? "border-[#6366F1]/50 bg-[#6366F1]/15 text-[#C7D2FE]"
                        : "border-[#27272A] bg-[#18181B] text-[#71717A]"
                  )}
                >
                  Шаг 2: 3x ЛКМ по абзацу
                </span>
              </div>

              <p
                onClick={(e) => {
                  onStartTimer();
                  if (e.detail === 2) {
                    const sel =
                      window.getSelection()?.toString().trim().toLowerCase() ??
                      "";
                    if (sel === "алгоритм") {
                      setMs3WordDone(true);
                      setHintText(
                        "Слово выделено! Теперь сделайте тройной клик по абзацу."
                      );
                    }
                  } else if (e.detail === 3 && ms3WordDone) {
                    setMs3ParaDone(true);
                    setHintText("Весь абзац выделен!");
                    if (!isSolved) onSolved();
                  }
                }}
                className={cn(
                  "cursor-text select-text rounded-lg p-3 text-base leading-relaxed transition-colors",
                  ms3ParaDone
                    ? "bg-[#10B981]/20 text-white"
                    : "text-[#FAFAFA]"
                )}
              >
                Каждый разработчик знает, что хороший{" "}
                <strong className="text-[#818CF8]">алгоритм</strong> помогает
                решить сложную задачу быстро и точно.
              </p>
            </div>
          )}

          {/* ms4: Протягивание с зажатой ЛКМ */}
          {level.id === "ms4" && (
            <div className="flex flex-col gap-3 rounded-xl border border-[#27272A] bg-[#111114] p-5">
              <p
                onMouseUp={() => {
                  onStartTimer();
                  const sel = window.getSelection()?.toString() ?? "";
                  setMs4SelectedText(sel);
                  if (sel === "быстрый старт") {
                    setHintText("Точное выделение без лишних пробелов!");
                    if (!isSolved) onSolved();
                  } else if (sel.trim() === "быстрый старт") {
                    setHintText(
                      "Почти! Уберите лишний пробел в начале или конце выделения."
                    );
                  }
                }}
                className="cursor-text select-text text-base leading-relaxed text-[#FAFAFA]"
              >
                Для новичков в BindLab подготовлен{" "}
                <span className="font-semibold text-[#818CF8]">
                  быстрый старт
                </span>{" "}
                с интерактивными подсказками.
              </p>
              <div className="font-mono text-xs text-[#A1A1AA]">
                Выделено:{" "}
                <span className="text-[#FAFAFA]">
                  {ms4SelectedText ? `«${ms4SelectedText}»` : "ничего"}
                </span>
              </div>
            </div>
          )}

          {/* ms5: Контекстное меню ПКМ */}
          {level.id === "ms5" && (
            <div className="relative h-[220px] rounded-xl border border-[#27272A] bg-[#111114] p-5">
              <div
                onContextMenu={(e) => {
                  e.preventDefault();
                  onStartTimer();
                  const rect =
                    e.currentTarget.parentElement?.getBoundingClientRect();
                  setCtxMenuPos({
                    x: rect ? e.clientX - rect.left : 40,
                    y: rect ? e.clientY - rect.top : 60,
                  });
                  setHintText("Выберите «Свойства» или «Переименовать»");
                }}
                className={cn(
                  "flex max-w-xs cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors",
                  ms5ActionDone
                    ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                    : "border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:border-[#6366F1]"
                )}
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-[#818CF8]" />
                  <span className="font-mono">
                    {ms5ActionDone === "rename"
                      ? "report_final.txt"
                      : "report.txt"}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#A1A1AA]">ПКМ</span>
              </div>

              {ctxMenuPos && (
                <div
                  style={{ left: ctxMenuPos.x, top: ctxMenuPos.y }}
                  className="absolute z-20 flex w-44 flex-col overflow-hidden rounded-lg border border-[#3F3F46] bg-[#202025] p-1 shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => setCtxMenuPos(null)}
                    className="rounded px-3 py-1.5 text-left text-xs text-[#A1A1AA] hover:bg-white/5 hover:text-[#FAFAFA]"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCtxMenuPos(null);
                      setMs5ActionDone("rename");
                      if (!isSolved) onSolved();
                    }}
                    className="rounded px-3 py-1.5 text-left text-xs font-medium text-[#FAFAFA] hover:bg-[#6366F1]/25"
                  >
                    Переименовать
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCtxMenuPos(null);
                      setMs5ActionDone("props");
                      if (!isSolved) onSolved();
                    }}
                    className="rounded px-3 py-1.5 text-left text-xs font-medium text-[#FAFAFA] hover:bg-[#6366F1]/25"
                  >
                    Свойства
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ms6: Прокрутка колёсиком вниз и кнопка */}
          {level.id === "ms6" && (
            <div
              onScroll={(e) => {
                onStartTimer();
                const box = e.currentTarget;
                if (box.scrollTop + box.clientHeight >= box.scrollHeight - 24) {
                  setMs6ReachedBottom(true);
                  setHintText("Конец ленты достигнут — нажмите «Готово»");
                }
              }}
              className="h-[220px] overflow-y-auto rounded-xl border border-[#27272A] bg-[#111114] p-4"
            >
              <div className="flex h-[540px] flex-col justify-between text-xs text-[#A1A1AA]">
                <span>Запись #1 — прокрутите колёсико мыши вниз</span>
                <span>Запись #2 — продолжайте крутить колёсико</span>
                <span>Запись #3 — середина ленты</span>
                <span>Запись #4 — кнопка уже близко</span>
                <div className="flex items-center justify-between rounded-lg border border-[#27272A] bg-[#18181B] p-3">
                  <span className="text-sm text-[#FAFAFA]">
                    Вы добрались до конца ленты!
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isSolved) onSolved();
                    }}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white",
                      ms6ReachedBottom
                        ? "bg-[#10B981] hover:bg-[#059669]"
                        : "bg-[#6366F1] hover:bg-[#4F46E5]"
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Готово</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ms7: Открытие 3 ссылок в фоне (СКМ) */}
          {level.id === "ms7" && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-[#27272A] bg-[#111114] p-4">
              <div className="font-mono text-xs text-[#A1A1AA]">
                Открыто в фоне: {openedLinks.length} / {BG_LINKS.length}
              </div>
              {BG_LINKS.map((link) => {
                const done = openedLinks.includes(link.id);
                return (
                  <div
                    key={link.id}
                    onMouseDown={(e) => {
                      if (e.button === 1) e.preventDefault();
                    }}
                    onAuxClick={(e) => {
                      if (e.button === 1) {
                        e.preventDefault();
                        onStartTimer();
                        if (!done) {
                          const next = [...openedLinks, link.id];
                          setOpenedLinks(next);
                          setHintText(
                            `Открыто в фоне: ${next.length} / ${BG_LINKS.length}`
                          );
                          if (next.length >= BG_LINKS.length && !isSolved) {
                            onSolved();
                          }
                        }
                      }
                    }}
                    onClick={() => {
                      if (!done) {
                        setHintText(
                          "Нажмите именно колёсиком мыши (СКМ) по ссылке!"
                        );
                      }
                    }}
                    className={cn(
                      "flex cursor-pointer items-center justify-between rounded-lg border px-4 py-2.5 text-sm transition-colors",
                      done
                        ? "border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]"
                        : "border-[#27272A] bg-[#18181B] text-[#818CF8] hover:border-[#6366F1]"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{link.title}</span>
                    </span>
                    <span className="font-mono text-xs">
                      {done ? "Открыто в фоне" : "СКМ"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* ms8: Закрытие 3 вкладок СКМ */}
          {level.id === "ms8" && (
            <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#111114]">
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#27272A] bg-[#18181B] px-3 pt-2.5">
                <div className="rounded-t-lg border border-b-0 border-[#27272A] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-[#FAFAFA]">
                  Урок (оставить)
                </div>

                {adTabs.map((tab) => (
                  <div
                    key={tab}
                    onMouseDown={(e) => {
                      if (e.button === 1) e.preventDefault();
                    }}
                    onAuxClick={(e) => {
                      if (e.button === 1) {
                        e.preventDefault();
                        onStartTimer();
                        const next = adTabs.filter((t) => t !== tab);
                        setAdTabs(next);
                        setHintText(`Осталось закрыть: ${next.length}`);
                        if (next.length === 0 && !isSolved) {
                          onSolved();
                        }
                      }
                    }}
                    onClick={() =>
                      setHintText(
                        "Нажмите именно колёсиком мыши (СКМ) по вкладке!"
                      )
                    }
                    className="flex cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 border-[#27272A] bg-[#202025] px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
                  >
                    <span>{tab}</span>
                    <X className="h-3 w-3 opacity-50" />
                  </div>
                ))}
              </div>

              <div className="p-5 text-sm text-[#A1A1AA]">
                Нажмите{" "}
                <strong className="text-[#818CF8]">колёсиком мыши</strong> по
                каждой из 3 рекламных вкладок, чтобы закрыть их.
              </div>
            </div>
          )}

          {/* ms9: Масштабирование Ctrl + Колёсико до 150% */}
          {level.id === "ms9" && (
            <div
              ref={zoomBoxRef}
              className="flex h-[220px] flex-col items-center justify-center gap-4 overflow-hidden rounded-xl border border-[#27272A] bg-[#111114] p-4"
            >
              <div
                style={{ transform: `scale(${(zoom / 100).toFixed(2)})` }}
                className="rounded-xl border border-[#6366F1]/40 bg-[#18181B] px-4 py-2.5 text-center transition-transform duration-100"
              >
                <div className="text-[9px] uppercase tracking-widest text-[#A1A1AA]">
                  Секретный код ({zoom}%)
                </div>
                <div className="font-mono text-xs font-bold text-[#818CF8]">
                  NOVA-150
                </div>
              </div>

              {zoom >= 150 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!isSolved) onSolved();
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-white hover:bg-[#059669]"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Подтвердить код NOVA-150</span>
                </button>
              )}
            </div>
          )}

          {/* ms10: Drag & Drop сортировка в 3 папки (.png, .pdf, .zip) */}
          {level.id === "ms10" && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#27272A] bg-[#111114] p-3">
                <span className="mr-1 text-xs text-[#A1A1AA]">
                  Осталось ({remainingFiles.length}):
                </span>
                {remainingFiles.map((file) => (
                  <div
                    key={file.id}
                    draggable
                    onDragStart={(e) => {
                      onStartTimer();
                      e.dataTransfer.setData("text/plain", file.id);
                    }}
                    className="flex cursor-grab items-center gap-1.5 rounded-lg border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 text-xs text-[#FAFAFA] active:cursor-grabbing"
                  >
                    {file.ext === "png" ? (
                      <FileImage className="h-3.5 w-3.5 text-[#818CF8]" />
                    ) : file.ext === "pdf" ? (
                      <FileText className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Archive className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    <span className="font-mono">{file.name}</span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(
                  [
                    { key: "png", title: "Картинки", accept: ".png" },
                    { key: "pdf", title: "Документы", accept: ".pdf" },
                    { key: "zip", title: "Архивы", accept: ".zip" },
                  ] as const
                ).map((folder) => (
                  <div
                    key={folder.key}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverFolder(folder.key);
                    }}
                    onDragLeave={() => setDragOverFolder(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverFolder(null);
                      const fileId = e.dataTransfer.getData("text/plain");
                      const file = remainingFiles.find((f) => f.id === fileId);
                      if (!file) return;

                      if (file.ext !== folder.key) {
                        setHintText(
                          `Файл ${file.name} нужно перетащить в папку для ${file.ext}!`
                        );
                        return;
                      }

                      const nextFiles = remainingFiles.filter(
                        (f) => f.id !== fileId
                      );
                      setRemainingFiles(nextFiles);
                      setSortedCounts((prev) => ({
                        ...prev,
                        [folder.key]: prev[folder.key] + 1,
                      }));
                      setHintText(`Отсортировано: ${file.name}`);

                      if (nextFiles.length === 0 && !isSolved) {
                        onSolved();
                      }
                    }}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-4 text-center transition-colors",
                      dragOverFolder === folder.key
                        ? "border-[#6366F1] bg-[#6366F1]/15"
                        : "border-[#3F3F46] bg-[#111114]"
                    )}
                  >
                    <Folder className="h-6 w-6 text-amber-300" />
                    <span className="text-xs font-semibold text-[#FAFAFA]">
                      {folder.title}
                    </span>
                    <span className="font-mono text-[11px] text-[#A1A1AA]">
                      {folder.accept} ({sortedCounts[folder.key]})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
