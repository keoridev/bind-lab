import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download, Eraser, Lock, Minus, Plus, RotateCw, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import {
  type ArtPage,
  EMPTY_ART_PAGE,
  MAX_PLACED,
  type PlacedSticker,
  type Sticker,
  useSessionStore,
} from "@/entities/session";
import { bigParty, cn, soundSynth } from "@/shared/lib";
import {
  type ColoringPage,
  PAGE_H,
  PAGE_W,
  type Paint,
  PAINTS,
  paintNeed,
  paintOpen,
  regionCount,
  STICKER_EDGE,
  STICKER_SIZE,
} from "../model/coloring";
import { savePicture } from "../model/savePicture";
import { ColoringArt } from "./ColoringArt";

type Tool = "paint" | "stickers";
/** Номер «краски» у ластика. */
const ERASER = 0;
const HISTORY = 40;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round = (v: number) => Math.round(v * 10) / 10;

const TOOL_BUTTON =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 text-base font-semibold text-text-primary hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-40";

function swatch(paint: Paint): string {
  if (paint.color) return paint.color;
  switch (paint.special) {
    case "gold":
      return "linear-gradient(135deg,#ffe89a,#f2b01e 35%,#fff3c4 50%,#f2b01e 65%,#c47f00)";
    case "rainbow":
      return "linear-gradient(90deg,#f8312f,#ff8a1f,#ffd234,#26b34b,#2f7de1,#8b5cf6)";
    case "dots":
      return "radial-gradient(circle at 30% 30%,#fff 0 16%,transparent 17%),radial-gradient(circle at 70% 68%,#fff 0 16%,transparent 17%),#ff8fc0";
    default:
      return "radial-gradient(circle at 28% 30%,#fff 0 8%,transparent 9%),radial-gradient(circle at 70% 45%,#ffd234 0 8%,transparent 9%),radial-gradient(circle at 42% 75%,#8fd6ff 0 8%,transparent 9%),#2a2160";
  }
}

/** Стол художника: раскрашиваем и клеим заработанные наклейки. */
export function ColoringStudio({
  page,
  stickers,
  onClose,
}: {
  page: ColoringPage;
  stickers: readonly Sticker[];
  onClose: () => void;
}) {
  const art = useSessionStore((s) => s.artbook[page.id]) ?? EMPTY_ART_PAGE;
  const saveArt = useSessionStore((s) => s.saveArt);
  const svgRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState<Tool>("paint");
  const [paintId, setPaintId] = useState(PAINTS[0].id);
  const [selected, setSelected] = useState<number | null>(null);
  const [past, setPast] = useState<ArtPage[]>([]);
  const [sample, setSample] = useState(false);
  /** Наклейка под пальцем: в память пишем, только когда её отпустили. */
  const [drag, setDrag] = useState<{ index: number; dx: number; dy: number; x: number; y: number } | null>(null);

  const mine = useMemo(() => stickers.filter((s) => s.unlocked), [stickers]);
  const legends = mine.filter((s) => s.rank === "legend").length;
  const regions = regionCount(page);
  const painted = Object.keys(art.fills).length;

  const artRef = useRef(art);
  useEffect(() => {
    artRef.current = art;
  }, [art]);

  const change = useCallback(
    (patch: Partial<ArtPage>, remember = true) => {
      const before = artRef.current;
      if (remember) setPast((list) => [...list.slice(-HISTORY + 1), before]);
      const next = { ...before, ...patch };
      artRef.current = next as ArtPage;
      saveArt(page.id, next);
    },
    [page.id, saveArt],
  );

  const fill = useCallback(
    (region: number) => {
      if (tool !== "paint") {
        setSelected(null);
        return;
      }
      const { fills, done } = artRef.current;
      if ((fills[region] ?? ERASER) === paintId) return;
      const next = { ...fills };
      if (paintId === ERASER) delete next[region];
      else next[region] = paintId;
      const complete = Object.keys(next).length >= regions;
      change({ fills: next, done: done || complete });
      soundSynth.playPop(paintId % 12);
      if (complete && Object.keys(fills).length < regions) {
        soundSynth.playFanfare();
        bigParty();
        toast.success("Готово! Рисунок закрашен целиком");
      }
    },
    [tool, paintId, regions, change],
  );

  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    setPast((list) => list.slice(0, -1));
    setSelected(null);
    change({ fills: last.fills, stickers: last.stickers }, false);
  };

  const place = (id: string) => {
    if (art.stickers.length >= MAX_PLACED) {
      toast.info(`На рисунок помещается ${MAX_PLACED} наклеек. Убери лишнюю`);
      return;
    }
    // Каждая следующая ложится чуть в стороне, чтобы не закрыть прошлую
    const n = art.stickers.length;
    const sticker = { id, x: 60 + ((n * 17) % 50) - 25, y: 45 + ((n * 11) % 30) - 15, s: 1, r: ((n * 7) % 21) - 10 };
    change({ stickers: [...art.stickers, sticker] });
    setSelected(n);
    soundSynth.playPop(6);
  };

  const edit = (index: number, patch: Partial<PlacedSticker>) =>
    change({ stickers: art.stickers.map((p, i) => (i === index ? { ...p, ...patch } : p)) });
  const resize = (by: number) => {
    if (selected !== null) edit(selected, { s: clamp(round(art.stickers[selected].s + by), 0.5, 3) });
  };
  const turn = () => {
    if (selected !== null) edit(selected, { r: (art.stickers[selected].r + 15) % 360 });
  };
  const remove = () => {
    if (selected === null) return;
    change({ stickers: art.stickers.filter((_, i) => i !== selected) });
    setSelected(null);
    svgRef.current?.focus();
  };

  const toPage = (e: PointerEvent) => {
    const box = svgRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - box.left) / box.width) * PAGE_W,
      y: ((e.clientY - box.top) / box.height) * PAGE_H,
    };
  };

  const stickerKeys = (e: KeyboardEvent, index: number) => {
    const p = art.stickers[index];
    const step = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
    if (step) edit(index, { x: clamp(p.x + step[0], 0, PAGE_W), y: clamp(p.y + step[1], 0, PAGE_H) });
    else if (e.key === "Delete" || e.key === "Backspace") remove();
    else if (e.key === "+" || e.key === "=") resize(0.2);
    else if (e.key === "-") resize(-0.2);
    else return;
    e.preventDefault();
  };

  const download = async () => {
    try {
      await savePicture(svgRef.current!, page.title);
    } catch {
      toast.error("Не получилось сохранить картинку. Попробуй ещё раз");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onClose} className={TOOL_BUTTON}>
          <ArrowLeft className="h-5 w-5" /> В книгу
        </button>
        <h1 className="order-last w-full text-center text-2xl font-extrabold sm:order-none sm:w-auto">{page.title}</h1>
        <div className="flex gap-2">
          <button type="button" onClick={undo} disabled={past.length === 0} className={TOOL_BUTTON}>
            <Undo2 className="h-5 w-5" /> <span className="max-sm:sr-only">Отменить</span>
          </button>
          <button type="button" onClick={() => void download()} className={TOOL_BUTTON}>
            <Download className="h-5 w-5" /> <span className="max-sm:sr-only">Скачать</span>
          </button>
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* Рисунок целиком на экране: 72% высоты при сторонах 4 : 3 */}
        <div className="coloring-sheet mx-auto w-full max-w-[96vh] bg-bg-primary">
          <div className="overflow-hidden rounded-xl border-2 border-border-strong bg-white">
            <ColoringArt
              page={page}
              art={art}
              svgRef={svgRef}
              onFill={fill}
              // Без touch-none палец прокручивал бы страницу вместо наклейки. На самой наклейке браузер его не слушает
              className={tool === "paint" ? "coloring-paint" : "coloring-stickers touch-none"}
            >
              {art.stickers.map((p, i) => {
                const at = drag?.index === i ? drag : p;
                return (
                  <g
                    key={i}
                    transform={`translate(${at.x} ${at.y}) rotate(${p.r}) scale(${p.s})`}
                    // Пока красим, наклейки не мешают попасть по рисунку
                    pointerEvents={tool === "paint" ? "none" : undefined}
                    {...(tool === "stickers" && {
                      role: "button",
                      tabIndex: 0,
                      "aria-label": `Наклейка ${stickers.find((s) => s.id === p.id)?.title ?? ""}. Двигай стрелками`,
                      "aria-pressed": selected === i,
                      className: "cursor-grab outline-none active:cursor-grabbing",
                      onFocus: () => setSelected(i),
                      onKeyDown: (e: KeyboardEvent) => stickerKeys(e, i),
                      onPointerDown: (e: PointerEvent<SVGGElement>) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const from = toPage(e);
                        setSelected(i);
                        setDrag({ index: i, dx: p.x - from.x, dy: p.y - from.y, x: p.x, y: p.y });
                      },
                      onPointerMove: (e: PointerEvent) => {
                        if (drag?.index !== i) return;
                        const to = toPage(e);
                        setDrag({
                          ...drag,
                          x: clamp(round(to.x + drag.dx), 0, PAGE_W),
                          y: clamp(round(to.y + drag.dy), 0, PAGE_H),
                        });
                      },
                      onPointerUp: () => {
                        if (drag && (drag.x !== p.x || drag.y !== p.y)) edit(i, { x: drag.x, y: drag.y });
                        setDrag(null);
                      },
                      onPointerCancel: () => setDrag(null),
                    })}
                  >
                    {tool === "stickers" && selected === i && (
                      <rect
                        data-tool
                        x={-STICKER_SIZE / 2}
                        y={-STICKER_SIZE / 2}
                        width={STICKER_SIZE}
                        height={STICKER_SIZE}
                        rx="2"
                        fill="rgb(47 125 225 / 0.12)"
                        stroke="#2f7de1"
                        strokeWidth={0.6 / p.s}
                        strokeDasharray={`${1.6 / p.s}`}
                      />
                    )}
                    <image
                      href={`/stickers/${p.id}.svg`}
                      x={-STICKER_SIZE / 2}
                      y={-STICKER_SIZE / 2}
                      width={STICKER_SIZE}
                      height={STICKER_SIZE}
                      style={STICKER_EDGE}
                    />
                  </g>
                );
              })}
            </ColoringArt>
          </div>
          {tool === "stickers" && (
            <div className="grid grid-cols-4 gap-2 py-2">
              <button
                type="button"
                aria-label="Крупнее"
                title="Крупнее"
                disabled={selected === null}
                onClick={() => resize(0.2)}
                className={TOOL_BUTTON}
              >
                <Plus className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Мельче"
                title="Мельче"
                disabled={selected === null}
                onClick={() => resize(-0.2)}
                className={TOOL_BUTTON}
              >
                <Minus className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Повернуть"
                title="Повернуть"
                disabled={selected === null}
                onClick={turn}
                className={TOOL_BUTTON}
              >
                <RotateCw className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Убрать"
                title="Убрать"
                disabled={selected === null}
                onClick={remove}
                className={TOOL_BUTTON}
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div
            role="group"
            aria-label="Чем занимаемся"
            className="grid grid-cols-2 gap-1 rounded-xl border border-border-subtle bg-bg-elevated p-1"
          >
            {(
              [
                ["paint", "Краски"],
                ["stickers", "Наклейки"],
              ] as const
            ).map(([id, title]) => (
              <button
                key={id}
                type="button"
                aria-pressed={tool === id}
                onClick={() => {
                  setTool(id);
                  setSelected(null);
                }}
                className={cn(
                  "min-h-11 cursor-pointer rounded-lg text-lg font-bold",
                  tool === id ? "bg-accent text-white" : "text-text-secondary hover:text-text-primary",
                )}
              >
                {title}
              </button>
            ))}
          </div>

          {tool === "paint" ? (
            <>
              <div role="group" aria-label="Краски" className="grid grid-cols-8 gap-2 lg:grid-cols-6">
                {PAINTS.map((p) => {
                  const open = paintOpen(p, mine.length, legends);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={open ? p.name : `${p.name}. ${paintNeed(p)}`}
                      title={open ? p.name : paintNeed(p)}
                      aria-pressed={paintId === p.id}
                      onClick={() => (open ? setPaintId(p.id) : toast.info(`${p.name}: ${paintNeed(p).toLowerCase()}`))}
                      style={{ background: swatch(p) }}
                      className={cn(
                        "flex aspect-square cursor-pointer items-center justify-center rounded-full border-2 border-black/25",
                        paintId === p.id && "scale-110 ring-3 ring-text-primary ring-offset-2 ring-offset-bg-primary",
                      )}
                    >
                      {!open && (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white">
                          <Lock className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={paintId === ERASER}
                  onClick={() => setPaintId(ERASER)}
                  className={cn(TOOL_BUTTON, paintId === ERASER && "border-accent bg-accent/10")}
                >
                  <Eraser className="h-5 w-5" /> Ластик
                </button>
                <button
                  type="button"
                  disabled={painted === 0}
                  onClick={() => change({ fills: {} })}
                  className={TOOL_BUTTON}
                >
                  Стереть всё
                </button>
              </div>
              <p className="text-base text-text-secondary">
                Выбери краску и нажимай на рисунок. Закрашено {painted} из {regions}.
              </p>
              <button type="button" aria-expanded={sample} onClick={() => setSample((v) => !v)} className={TOOL_BUTTON}>
                {sample ? "Спрятать образец" : "Показать образец"}
              </button>
              {sample && <ColoringArt page={page} sample className="rounded-lg" />}
            </>
          ) : (
            <>
              {mine.length === 0 ? (
                <p className="text-base text-text-secondary">
                  Наклеек пока нет. Пройди первый урок, и сразу появятся две.
                </p>
              ) : (
                <>
                  <p className="text-base text-text-secondary">
                    Нажми на наклейку, и она приклеится. Потом тащи её по рисунку.
                  </p>
                  <div
                    role="group"
                    aria-label="Мои наклейки"
                    className="grid max-h-[46vh] grid-cols-5 gap-1 overflow-y-auto pr-1 lg:grid-cols-4"
                  >
                    {mine.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        title={s.title}
                        aria-label={`Приклеить: ${s.title}`}
                        onClick={() => place(s.id)}
                        className="cursor-pointer rounded-lg p-1.5 hover:bg-surface-hover"
                      >
                        <img src={`/stickers/${s.id}.svg`} alt="" loading="lazy" className="aspect-square w-full" />
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
