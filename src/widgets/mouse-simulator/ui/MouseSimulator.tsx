import { useEffect, useRef, useState } from "react";
import {
  Check,
  Crosshair,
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

const TARGET_POSITIONS = [
  { x: 18, y: 24, size: 56 },
  { x: 68, y: 20, size: 44 },
  { x: 42, y: 62, size: 36 },
  { x: 78, y: 66, size: 28 },
  { x: 24, y: 70, size: 22 },
];

interface SortFile {
  id: string;
  name: string;
  ext: "png" | "txt";
}

const INITIAL_SORT_FILES: SortFile[] = [
  { id: "f1", name: "logo.png", ext: "png" },
  { id: "f2", name: "notes.txt", ext: "txt" },
  { id: "f3", name: "hero.png", ext: "png" },
  { id: "f4", name: "plan.txt", ext: "txt" },
  { id: "f5", name: "icon.png", ext: "png" },
];

export function MouseSimulator({
  level,
  isSolved,
  onStartTimer,
  onSolved,
}: MouseSimulatorProps) {
  const [hintText, setHintText] = useState("Полигон активен");

  // ms1: Точный клик
  const [targetIdx, setTargetIdx] = useState(0);

  // ms2: Двойной клик
  const [folderSelected, setFolderSelected] = useState(false);
  const [folderOpened, setFolderOpened] = useState(false);

  // ms3: Выделение слова
  const [selectedWordOk, setSelectedWordOk] = useState(false);

  // ms4: Выделение абзаца тройным кликом
  const [paraSelected, setParaSelected] = useState(false);

  // ms5: Закрытие 3 вкладок СКМ
  const [adTabs, setAdTabs] = useState<string[]>([
    "Реклама 1",
    "Реклама 2",
    "Реклама 3",
  ]);

  // ms6: Контекстное меню ПКМ
  const [ctxMenuPos, setCtxMenuPos] = useState<{ x: number; y: number } | null>(
    null
  );
  const [renamed, setRenamed] = useState(false);

  // ms7: Drag & Drop сортировка
  const [remainingFiles, setRemainingFiles] =
    useState<SortFile[]>(INITIAL_SORT_FILES);
  const [dragOverFolder, setDragOverFolder] = useState<"png" | "txt" | null>(
    null
  );
  const [sortedCounts, setSortedCounts] = useState({ png: 0, txt: 0 });

  // ms8: Горизонтальный скролл Shift + Колесо
  const scrollXRef = useRef<HTMLDivElement | null>(null);
  const [scrolledRight, setScrolledRight] = useState(false);

  // Сброс локальных состояний при смене уровня
  useEffect(() => {
    setHintText("Полигон активен");
    setTargetIdx(0);
    setFolderSelected(false);
    setFolderOpened(false);
    setSelectedWordOk(false);
    setParaSelected(false);
    setAdTabs(["Реклама 1", "Реклама 2", "Реклама 3"]);
    setCtxMenuPos(null);
    setRenamed(false);
    setRemainingFiles(INITIAL_SORT_FILES);
    setDragOverFolder(null);
    setSortedCounts({ png: 0, txt: 0 });
    setScrolledRight(false);
  }, [level.id]);

  // Поддержка Delete для уровня ms3
  useEffect(() => {
    if (level.id !== "ms3") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Delete" && selectedWordOk && !isSolved) {
        onSolved();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [level.id, selectedWordOk, isSolved, onSolved]);

  return (
    <section className="flex flex-col overflow-hidden rounded-[14px] border border-[#27272A] bg-[#18181B]">
      <div className="flex items-center justify-between border-b border-[#27272A] bg-[#111114] px-4 py-2.5">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#FAFAFA]">
          <Mouse className="h-4 w-4 text-[#6366F1]" />
          <span>Полигон для тренировки мыши</span>
        </div>
        <span className="font-mono text-xs text-[#A1A1AA]">{hintText}</span>
      </div>

      <div className="min-h-[280px] bg-[#09090B] p-5">
        {/* ms1: Точный клик ЛКМ */}
        {level.id === "ms1" && (
          <div className="relative h-[240px] w-full overflow-hidden rounded-xl border border-[#27272A] bg-[#111114]">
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
          <div className="flex h-[240px] flex-col items-center justify-center gap-4 rounded-xl border border-[#27272A] bg-[#111114]">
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

        {/* ms3: Выделение слова 2x ЛКМ */}
        {level.id === "ms3" && (
          <div className="flex flex-col gap-4 rounded-xl border border-[#27272A] bg-[#111114] p-5">
            <p
              onDoubleClick={() => {
                onStartTimer();
                const sel =
                  window.getSelection()?.toString().trim().toLowerCase() ?? "";
                if (sel === "алгоритм") {
                  setSelectedWordOk(true);
                  setHintText("Слово «алгоритм» выделено — нажмите Подтвердить");
                } else {
                  setHintText("Выделите двойным кликом именно слово «алгоритм»");
                }
              }}
              className="select-text text-base leading-relaxed text-[#FAFAFA]"
            >
              Каждый программист знает, что хороший{" "}
              <span className="font-semibold text-[#818CF8]">алгоритм</span>{" "}
              помогает решить задачу быстро и без ошибок.
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={!selectedWordOk}
                onClick={() => {
                  if (selectedWordOk && !isSolved) onSolved();
                }}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-xs font-semibold transition-colors",
                  selectedWordOk
                    ? "bg-[#10B981] text-white hover:bg-[#059669]"
                    : "cursor-not-allowed border border-[#27272A] bg-[#18181B] text-[#71717A]"
                )}
              >
                <Check className="h-4 w-4" />
                <span>Подтвердить</span>
              </button>
              <span className="text-xs text-[#A1A1AA]">
                или нажмите Delete после выделения
              </span>
            </div>
          </div>
        )}

        {/* ms4: Выделение абзаца тройным кликом */}
        {level.id === "ms4" && (
          <div className="rounded-xl border border-[#27272A] bg-[#111114] p-5">
            <p
              onClick={(e) => {
                onStartTimer();
                if (e.detail === 3) {
                  setParaSelected(true);
                  setHintText("Весь абзац выделен тройным кликом!");
                  if (!isSolved) onSolved();
                } else if (e.detail === 2) {
                  setHintText("Ещё один клик! Нужен тройной клик (3x ЛКМ)");
                }
              }}
              className={cn(
                "cursor-text select-text rounded-lg p-3 text-base leading-relaxed transition-colors",
                paraSelected
                  ? "bg-[#6366F1]/25 text-white ring-1 ring-[#6366F1]"
                  : "text-[#FAFAFA]"
              )}
            >
              Тройной клик левой кнопкой мыши позволяет мгновенно выделить весь
              абзац текста целиком. Это экономит много времени при копировании
              длинных заметок или фрагментов статей в браузере.
            </p>
          </div>
        )}

        {/* ms5: Клик колёсиком по 3 вкладкам */}
        {level.id === "ms5" && (
          <div className="overflow-hidden rounded-xl border border-[#27272A] bg-[#111114]">
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#27272A] bg-[#18181B] px-3 pt-2.5">
              <div className="rounded-t-lg border border-b-0 border-[#27272A] bg-[#09090B] px-3 py-1.5 text-xs font-medium text-[#FAFAFA]">
                Урок (оставить)
              </div>

              {adTabs.map((tab) => (
                <div
                  key={tab}
                  onMouseDown={(e) => {
                    if (e.button === 1) {
                      e.preventDefault();
                    }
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
                  onClick={() => {
                    setHintText(
                      "Нажмите именно колёсиком мыши (СКМ) по вкладке!"
                    );
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 border-[#27272A] bg-[#202025] px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-[#FAFAFA]"
                >
                  <span>{tab}</span>
                  <X className="h-3 w-3 opacity-50" />
                </div>
              ))}
            </div>

            <div className="p-6 text-sm text-[#A1A1AA]">
              Нажмите <strong className="text-[#818CF8]">колёсиком мыши</strong>{" "}
              по каждой из 3 рекламных вкладок, чтобы закрыть их.
            </div>
          </div>
        )}

        {/* ms6: Контекстное меню ПКМ */}
        {level.id === "ms6" && (
          <div className="relative h-[240px] rounded-xl border border-[#27272A] bg-[#111114] p-5">
            <div
              onContextMenu={(e) => {
                e.preventDefault();
                onStartTimer();
                const rect = e.currentTarget.parentElement?.getBoundingClientRect();
                setCtxMenuPos({
                  x: rect ? e.clientX - rect.left : 40,
                  y: rect ? e.clientY - rect.top : 60,
                });
                setHintText("Выберите «Переименовать» в меню");
              }}
              className={cn(
                "flex max-w-xs cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors",
                renamed
                  ? "border-[#10B981] bg-[#10B981]/15 text-[#10B981]"
                  : "border-[#27272A] bg-[#18181B] text-[#FAFAFA] hover:border-[#6366F1]"
              )}
            >
              <div className="flex items-center gap-2.5">
                <FileText className="h-4 w-4 text-[#818CF8]" />
                <span className="font-mono">
                  {renamed ? "report_final.txt" : "report.txt"}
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
                    setRenamed(true);
                    if (!isSolved) onSolved();
                  }}
                  className="rounded px-3 py-1.5 text-left text-xs font-medium text-[#FAFAFA] hover:bg-[#6366F1]/25"
                >
                  Переименовать
                </button>
                <button
                  type="button"
                  onClick={() => setCtxMenuPos(null)}
                  className="rounded px-3 py-1.5 text-left text-xs text-[#A1A1AA] hover:bg-white/5 hover:text-[#FAFAFA]"
                >
                  Удалить
                </button>
              </div>
            )}
          </div>
        )}

        {/* ms7: Drag & Drop сортировка файлов */}
        {level.id === "ms7" && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2 rounded-xl border border-[#27272A] bg-[#111114] p-4">
              <span className="text-xs font-medium text-[#A1A1AA]">
                Файлы для сортировки ({remainingFiles.length})
              </span>
              <div className="flex flex-wrap gap-2">
                {remainingFiles.map((file) => (
                  <div
                    key={file.id}
                    draggable
                    onDragStart={(e) => {
                      onStartTimer();
                      e.dataTransfer.setData("text/plain", file.id);
                    }}
                    className="flex cursor-grab items-center gap-2 rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-xs text-[#FAFAFA] active:cursor-grabbing"
                  >
                    {file.ext === "png" ? (
                      <FileImage className="h-3.5 w-3.5 text-[#818CF8]" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    <span className="font-mono">{file.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { key: "png", title: "Изображения", accept: ".png" },
                  { key: "txt", title: "Документы", accept: ".txt" },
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
                        `Файл ${file.name} нужно перетащить в другую папку!`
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
                    "flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-4 text-center transition-colors",
                    dragOverFolder === folder.key
                      ? "border-[#6366F1] bg-[#6366F1]/15"
                      : "border-[#3F3F46] bg-[#111114]"
                  )}
                >
                  <Folder className="h-7 w-7 text-amber-300" />
                  <span className="text-xs font-semibold text-[#FAFAFA]">
                    {folder.title}
                  </span>
                  <span className="font-mono text-[11px] text-[#A1A1AA]">
                    Файлы {folder.accept} ({sortedCounts[folder.key]})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ms8: Горизонтальный скролл Shift + Колесо */}
        {level.id === "ms8" && (
          <div
            ref={scrollXRef}
            onWheel={(e) => {
              onStartTimer();
              const box = scrollXRef.current;
              if (box && e.shiftKey && Math.abs(e.deltaY) > 0 && e.deltaX === 0) {
                box.scrollLeft += e.deltaY;
              }
            }}
            onScroll={(e) => {
              const box = e.currentTarget;
              if (
                box.scrollLeft + box.clientWidth >= box.scrollWidth - 16 &&
                !scrolledRight
              ) {
                setScrolledRight(true);
                setHintText("Финиш достигнут!");
                if (!isSolved) onSolved();
              }
            }}
            className="overflow-x-auto whitespace-nowrap rounded-xl border border-[#27272A] bg-[#111114] p-4"
          >
            <div className="flex h-[180px] w-[1050px] items-center justify-between text-xs">
              <span className="rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-[#FAFAFA]">
                Столбец 1 (Старт)
              </span>
              <span className="rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-[#A1A1AA]">
                Столбец 2
              </span>
              <span className="rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-[#A1A1AA]">
                Столбец 3
              </span>
              <span className="rounded-lg border border-[#27272A] bg-[#18181B] px-3 py-2 text-[#A1A1AA]">
                Столбец 4
              </span>
              <span className="rounded-lg border border-[#10B981]/50 bg-[#10B981]/10 px-3 py-2 font-semibold text-[#10B981]">
                Финишная отметка
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

