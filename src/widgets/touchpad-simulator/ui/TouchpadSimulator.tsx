import { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Touchpad } from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { cn } from "@/shared/lib";

interface TouchpadSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  onStartTimer: () => void;
  onSolved: () => void;
}

export function TouchpadSimulator({
  level,
  isSolved,
  onStartTimer,
  onSolved,
}: TouchpadSimulatorProps) {
  const [activeFingers, setActiveFingers] = useState(0);
  const [padStatus, setPadStatus] = useState(
    "Выполните жест на тачпаде в зоне справа"
  );
  const [deltaText, setDeltaText] = useState("0, 0");
  const [zoom, setZoom] = useState(100);
  const [actionHint, setActionHint] = useState("");

  // Состояния сцен
  const [folderOpened, setFolderOpened] = useState(false);
  const [ctxOpen, setCtxOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [dropped, setDropped] = useState(false);

  const fingerTimerRef = useRef<number | null>(null);
  const scrollXRef = useRef<HTMLDivElement | null>(null);
  const zoomBoxRef = useRef<HTMLDivElement | null>(null);

  const pulseFingers = useCallback((count: number, label: string) => {
    setActiveFingers(count);
    setPadStatus(label);
    if (fingerTimerRef.current !== null) {
      window.clearTimeout(fingerTimerRef.current);
    }
    fingerTimerRef.current = window.setTimeout(() => {
      setActiveFingers(0);
    }, 380);
  }, []);

  const completeThreeFingerTap = useCallback(
    (label: string) => {
      onStartTimer();
      pulseFingers(3, label);
      if (!isSolved) onSolved();
    },
    [isSolved, onSolved, onStartTimer, pulseFingers],
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      setActiveFingers(0);
      setDeltaText("0, 0");
      setZoom(100);
      setPadStatus("Выполните жест на тачпаде в зоне справа");
      setActionHint("");
      setFolderOpened(false);
      setCtxOpen(false);
      setDragOver(false);
      setDropped(false);
    }, 0);
    return () => window.clearTimeout(id);
  }, [level.id]);

  useEffect(() => {
    return () => {
      if (fingerTimerRef.current !== null) {
        window.clearTimeout(fingerTimerRef.current);
      }
    };
  }, []);

  // Обработка Pinch-to-Zoom (Ctrl + wheel) с passive: false
  useEffect(() => {
    if (level.id !== "tp3") return;
    const el = zoomBoxRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      onStartTimer();
      const step = e.deltaY < 0 ? 12 : -12;
      setZoom((prev) => {
        const next = Math.max(60, Math.min(220, prev + step));
        pulseFingers(2, `Щипок (Масштаб ${next}%)`);
        if (next >= 150 && !isSolved) {
          onSolved();
        }
        return next;
      });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [level.id, isSolved, onStartTimer, onSolved, pulseFingers]);

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
      {/* Левая карточка: сенсор тачпада */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border-subtle bg-bg-card shadow-card p-4">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
          <Touchpad className="h-4 w-4 text-accent" />
          <span>Сенсор тачпада</span>
        </div>

        <div className="flex h-44 flex-col items-center justify-center gap-3 rounded-xl border border-border-subtle bg-bg-primary p-4 text-center">
          <div className="flex items-center gap-2.5">
            {[1, 2, 3].map((num) => (
              <span
                key={num}
                className={cn(
                  "h-3.5 w-3.5 rounded-full border transition-all duration-150",
                  activeFingers >= num
                    ? "scale-125 border-accent bg-accent"
                    : "border-border-strong bg-bg-card"
                )}
              />
            ))}
          </div>
          <p className="text-xs text-text-secondary">{padStatus}</p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs text-text-secondary">
          <div className="py-1">
            Сдвиг:{" "}
            <strong className="tabular-nums text-text-primary">{deltaText}</strong>
          </div>
          <div className="py-1">
            Масштаб:{" "}
            <strong className="tabular-nums text-text-primary">{zoom}%</strong>
          </div>
        </div>
      </div>

      {/* Правая область жестов */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-card shadow-card">
        <div className="flex items-center justify-between border-b border-border-subtle bg-bg-elevated px-4 py-2.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
            <Plus className="h-4 w-4 text-success" />
            <span>Тренируйся здесь</span>
          </div>
          <span className="tabular-nums text-[11.5px] text-text-secondary">
            {actionHint}
          </span>
        </div>

        <div className="relative flex-1 bg-bg-card p-3">
          {level.id === "tp1" && (
            <div
              onWheel={(e) => {
                onStartTimer();
                setDeltaText(`${Math.round(e.deltaX)}, ${Math.round(e.deltaY)}`);
                pulseFingers(2, "Скролл двумя пальцами");
              }}
              onScroll={(e) => {
                const box = e.currentTarget;
                if (
                  box.scrollTop + box.clientHeight >= box.scrollHeight - 16 &&
                  !isSolved
                ) {
                  setActionHint("Прокручено до конца");
                  onSolved();
                }
              }}
              tabIndex={0}
              role="region"
              aria-label="Документ для прокрутки"
              className="h-[220px] overflow-y-auto rounded-xl border border-border-subtle bg-bg-card p-4 text-sm text-text-secondary"
            >
              <p className="mb-4 text-text-primary">
                Проведите двумя пальцами по тачпаду вниз, чтобы пролистать
                документ.
              </p>
              <div className="flex h-[460px] flex-col justify-between text-xs text-text-muted">
                <span>Строка 10: начало документа</span>
                <span>Строка 20: середина текста</span>
                <span>Строка 30: продолжайте скролл вниз</span>
                <div className="flex items-center justify-between rounded-lg border border-success/50 bg-success/10 px-3 py-2 text-success">
                  <span>Цель достигнута: конец документа</span>
                  <span className="tabular-nums">100%</span>
                </div>
              </div>
            </div>
          )}

          {level.id === "tp2" && (
            <div
              ref={scrollXRef}
              onWheel={(e) => {
                onStartTimer();
                const box = scrollXRef.current;
                if (box && e.shiftKey && Math.abs(e.deltaY) > 0 && e.deltaX === 0) {
                  box.scrollLeft += e.deltaY;
                }
                setDeltaText(`${Math.round(e.deltaX)}, ${Math.round(e.deltaY)}`);
                pulseFingers(2, "Горизонтальный скролл");
              }}
              onScroll={(e) => {
                const box = e.currentTarget;
                if (
                  box.scrollLeft + box.clientWidth >= box.scrollWidth - 16 &&
                  !isSolved
                ) {
                  setActionHint("Финишная колонка видна");
                  onSolved();
                }
              }}
              className="overflow-x-auto whitespace-nowrap rounded-xl border border-border-subtle bg-bg-card p-4"
            >
              <div className="flex h-[180px] w-[980px] items-center justify-between text-xs">
                <span className="rounded-lg border border-border-subtle bg-bg-primary px-3 py-2 text-text-primary">
                  Колонка 1 (Старт)
                </span>
                <span className="rounded-lg border border-border-subtle bg-bg-primary px-3 py-2 text-text-secondary">
                  Колонка 2
                </span>
                <span className="rounded-lg border border-border-subtle bg-bg-primary px-3 py-2 text-text-secondary">
                  Колонка 3
                </span>
                <span className="rounded-lg border border-success/50 bg-success/10 px-3 py-2 text-success">
                  Колонка 4 (Финиш)
                </span>
              </div>
            </div>
          )}

          {level.id === "tp3" && (
            <div
              ref={zoomBoxRef}
              className="flex h-[220px] items-center justify-center overflow-hidden rounded-xl border border-border-subtle bg-bg-card"
            >
              <div
                style={{ transform: `scale(${(zoom / 100).toFixed(2)})` }}
                className="rounded-xl border border-accent/50 bg-accent/15 px-5 py-3 tabular-nums text-sm font-semibold text-text-primary transition-transform duration-100"
              >
                Схема архитектуры · {zoom}%
              </div>
            </div>
          )}

          {level.id === "tp4" && (
            <div
              onDoubleClick={() => {
                onStartTimer();
                setFolderOpened(true);
                pulseFingers(1, "Двойной тап выполнен");
                if (!isSolved) onSolved();
              }}
              className={cn(
                "flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors",
                folderOpened
                  ? "border-success bg-success/10 text-success"
                  : "border-border-subtle bg-bg-card text-text-primary hover:border-border-strong"
              )}
            >
              <span>Папка: Проекты_2026</span>
              <span className="tabular-nums text-xs text-text-secondary">
                Сделайте двойной тап
              </span>
            </div>
          )}

          {level.id === "tp5" && (
            <div
              onDoubleClick={() => {
                onStartTimer();
                const sel = window.getSelection()?.toString().trim() ?? "";
                pulseFingers(1, `Выделено: ${sel || "слово"}`);
                if (sel.toLowerCase().includes("алгоритм") && !isSolved) {
                  onSolved();
                }
              }}
              className="rounded-xl border border-border-subtle bg-bg-card p-5 text-[15px] leading-relaxed text-text-primary"
            >
              Быстрый <strong className="text-accent-faint">Алгоритм</strong>{" "}
              ускоряет поиск данных в любой системе.
            </div>
          )}

          {level.id === "tp6" && (
            <div className="relative">
              <div
                onContextMenu={(e) => {
                  e.preventDefault();
                  onStartTimer();
                  pulseFingers(2, "Тап двумя пальцами");
                  setCtxOpen(true);
                }}
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-card px-4 py-3 text-sm text-text-primary"
              >
                <span>Файл: Отчет.pdf</span>
                <span className="tabular-nums text-xs text-text-secondary">
                  Тап 2 пальцами
                </span>
              </div>

              {ctxOpen && (
                <div className="mt-2 flex w-48 flex-col overflow-hidden rounded-lg border border-border-strong bg-surface-hover p-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => setCtxOpen(false)}
                    className="rounded px-3 py-1.5 text-left text-xs text-text-secondary hover:bg-text-primary/5 hover:text-text-primary"
                  >
                    Открыть
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCtxOpen(false);
                      if (!isSolved) onSolved();
                    }}
                    className="rounded px-3 py-1.5 text-left text-xs font-medium text-text-primary hover:bg-accent/25"
                  >
                    Переименовать
                  </button>
                  <button
                    type="button"
                    onClick={() => setCtxOpen(false)}
                    className="rounded px-3 py-1.5 text-left text-xs text-text-secondary hover:bg-text-primary/5 hover:text-text-primary"
                  >
                    Копировать
                  </button>
                </div>
              )}
            </div>
          )}

          {level.id === "tp7" && (
            <div className="flex flex-col gap-3">
              <div
                role="link"
                tabIndex={0}
                // Колёсико/«тап тремя пальцами» (если ОС отдаёт его как средний клик): гасим автоскролл Windows
                onMouseDown={(e) => {
                  if (e.button === 1) e.preventDefault();
                }}
                onAuxClick={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    completeThreeFingerTap("Тап тремя пальцами (Средний клик)");
                  }
                }}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    completeThreeFingerTap("Открыто в новой вкладке (Ctrl + клик)");
                  } else {
                    pulseFingers(1, "Обычный клик — ссылка открылась бы в этой же вкладке. Нужна новая вкладка!");
                  }
                }}
                className="flex cursor-pointer items-center justify-between rounded-xl border border-border-subtle bg-bg-card px-4 py-3 text-sm text-text-primary hover:border-accent"
              >
                <span>Ссылка: Документация API</span>
                <span className="tabular-nums text-xs text-text-secondary">
                  Тап 3 пальцами / Ctrl+клик
                </span>
              </div>

              <div className="rounded-xl border border-border-subtle bg-bg-card p-4 text-[13px] leading-snug text-text-secondary">
                <p className="mb-2 font-semibold text-text-primary">
                  Как выполнить этот жест
                </p>
                <ol className="list-decimal space-y-1 pl-5">
                  <li>
                    Проще всего: <b className="text-text-primary">зажми Ctrl</b> (на Mac — ⌘) и кликни по
                    ссылке выше.
                  </li>
                  <li>
                    Или нажми по ссылке <b className="text-text-primary">колёсиком мыши</b>.
                  </li>
                  <li>
                    Тап тремя пальцами браузер может не увидеть: на многих ноутбуках его
                    перехватывает система (поиск, жесты окон). Это нормально.
                  </li>
                </ol>
                <button
                  type="button"
                  onClick={() => completeThreeFingerTap("Тап тремя пальцами (показан вручную)")}
                  className="mt-3 cursor-pointer rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs font-medium text-text-primary transition-colors hover:border-border-strong"
                >
                  Мой тачпад не отдаёт жест — засчитать тап тремя пальцами
                </button>
              </div>
            </div>
          )}

          {level.id === "tp8" && (
            <div className="space-y-6">
              {!dropped && (
                <div
                  draggable
                  onDragStart={(e) => {
                    onStartTimer();
                    e.dataTransfer.setData("text/plain", "archive");
                    pulseFingers(1, "Захват файла");
                  }}
                  className="flex cursor-grab items-center justify-between rounded-xl border border-border-subtle bg-bg-card px-4 py-3 text-sm text-text-primary active:cursor-grabbing"
                >
                  <span>Файл: Архив.zip (Перетащите меня)</span>
                  <span className="tabular-nums text-xs text-text-secondary">
                    Удержание + движение
                  </span>
                </div>
              )}

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  onStartTimer();
                  setDragOver(false);
                  setDropped(true);
                  pulseFingers(1, "Файл перемещен");
                  if (!isSolved) onSolved();
                }}
                className={cn(
                  "flex min-h-[76px] items-center justify-between rounded-xl border border-dashed px-4 py-3 text-sm transition-colors",
                  dropped || dragOver
                    ? "border-success bg-success/10 text-success"
                    : "border-border-strong bg-bg-card/60 text-text-secondary"
                )}
              >
                <span>Папка назначения: Готово</span>
                <span className="tabular-nums text-xs">
                  {dropped ? "Перемещено!" : "Бросьте файл сюда"}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

