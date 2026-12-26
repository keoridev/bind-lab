import { type ReactNode, type TouchEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Lock, Paintbrush } from "lucide-react";
import {
  type Artbook,
  type Sticker,
  STICKER_PAGES,
  type StickerPage,
  useSessionStore,
} from "@/entities/session";
import { activeProfile, burst, cn, soundSynth } from "@/shared/lib";
import { type ColoringPage, regionCount } from "../model/coloring";
import { ColoringArt } from "./ColoringArt";
import { StickerArt } from "./StickerArt";

/** Сколько наклеек на одной странице. */
const PER_PAGE = 6;
const FLIP_MS = 650;
/** Наклейки приклеены чуть криво, но всегда одинаково. */
const TILTS = [-5, 4, -2, 6, -4, 3];

type BookPage =
  | { kind: "cover" }
  | { kind: "contents" }
  | { kind: "stickers"; chapter: StickerPage; title: string; part: number; items: Sticker[] }
  | { kind: "coloring"; page: ColoringPage }
  | { kind: "end" };

interface Chapter {
  title: string;
  at: number;
  note: string;
}

function buildBook(stickers: readonly Sticker[], coloring: readonly ColoringPage[], artbook: Artbook) {
  const pages: BookPage[] = [{ kind: "cover" }, { kind: "contents" }];
  const chapters: Chapter[] = [];
  for (const { id, title } of STICKER_PAGES) {
    const items = stickers.filter((s) => s.page === id);
    chapters.push({
      title,
      at: pages.length,
      note: `${items.filter((s) => s.unlocked).length} из ${items.length}`,
    });
    // Делим поровну, чтобы в конце главы не осталась страница с одной наклейкой
    const parts = Math.ceil(items.length / PER_PAGE);
    for (let i = 0; i < parts; i++) {
      const [from, to] = [i, i + 1].map((n) => Math.round((n * items.length) / parts));
      pages.push({ kind: "stickers", chapter: id, title, part: i, items: items.slice(from, to) });
    }
  }
  if (coloring.length > 0) {
    chapters.push({
      title: "Раскраски",
      at: pages.length,
      note: `${coloring.filter((p) => artbook[p.id]?.done).length} из ${coloring.length}`,
    });
    for (const page of coloring) pages.push({ kind: "coloring", page });
  }
  if (pages.length % 2) pages.push({ kind: "end" });
  return { pages, chapters };
}

const media = (query: string) => ({
  subscribe: (notify: () => void) => {
    const list = window.matchMedia(query);
    list.addEventListener("change", notify);
    return () => list.removeEventListener("change", notify);
  },
  get: () => window.matchMedia(query).matches,
});
const WIDE = media("(min-width: 900px)");
const CALM = media("(prefers-reduced-motion: reduce)");

function Slot({ sticker, index }: { sticker: Sticker; index: number }) {
  // Новый key перезапускает анимацию
  const [taps, setTaps] = useState(0);
  const hidden = sticker.page === "secret" && !sticker.unlocked;
  const art = (
    <span
      key={taps}
      className={taps > 0 ? "sticker-tap block" : "block"}
      style={sticker.unlocked ? { rotate: `${TILTS[index % TILTS.length]}deg` } : undefined}
    >
      <StickerArt sticker={sticker} />
    </span>
  );
  return (
    <li className="flex flex-col items-center gap-1 text-center">
      {sticker.unlocked ? (
        <button
          type="button"
          aria-label={`${sticker.title}. Наклейка получена`}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            setTaps((n) => n + 1);
            soundSynth.playPop(sticker.rank === "legend" ? 14 : 4);
            burst(
              (box.left + box.width / 2) / window.innerWidth,
              (box.top + box.height / 2) / window.innerHeight,
              sticker.rank === "legend" ? 60 : 24,
            );
          }}
          className="cursor-pointer rounded-2xl"
        >
          {art}
        </button>
      ) : (
        art
      )}
      <span className="text-base leading-tight font-bold text-text-primary">{hidden ? "Секрет" : sticker.title}</span>
      <span className="text-sm leading-snug text-text-secondary">{sticker.how}</span>
      {!sticker.unlocked && sticker.goal > 1 && (
        <span className="text-sm font-bold text-accent-soft tabular-nums">
          {Math.floor(sticker.value).toLocaleString("ru")} из {sticker.goal.toLocaleString("ru")}
        </span>
      )}
    </li>
  );
}

interface ViewProps {
  /** Глава та же, что на соседней странице: название второй раз не пишем. */
  sameChapter?: boolean;
  stickers: readonly Sticker[];
  chapters: readonly Chapter[];
  artbook: Artbook;
  onGo: (page: number) => void;
  onColor: (id: string) => void;
}

function CoverPage({ stickers }: Pick<ViewProps, "stickers">) {
  const seen = useSessionStore((s) => s.seenStickers);
  const got = stickers.filter((s) => s.unlocked);
  const last = [...got].sort((a, b) => seen.indexOf(b.id) - seen.indexOf(a.id)).slice(0, 3);
  const name = activeProfile()?.name;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
      <div className="flex min-h-32 justify-center">
        {(last.length > 0 ? last : stickers.slice(0, 3)).map((s, i, all) => (
          <span key={s.id} className={cn(i > 0 && "-ml-5")} style={{ rotate: `${(i - (all.length - 1) / 2) * 11}deg` }}>
            <StickerArt sticker={s} className="sticker-large" />
          </span>
        ))}
      </div>
      <h1 className="text-4xl leading-tight font-extrabold text-text-primary sm:text-5xl">
        Книга наклеек
        {name && <span className="mt-2 block text-2xl font-bold break-words">{name}</span>}
      </h1>
      <p className="text-lg text-text-secondary">
        Собрано {got.length} из {stickers.length}
      </p>
    </div>
  );
}

function ContentsPage({ chapters, onGo }: Pick<ViewProps, "chapters" | "onGo">) {
  return (
    <nav aria-labelledby="book-contents" className="flex h-full flex-col">
      <h2 id="book-contents" className="mb-3 text-2xl font-extrabold text-text-primary">
        Что внутри
      </h2>
      {chapters.map((c) => (
        <button
          key={c.title}
          type="button"
          onClick={() => onGo(c.at)}
          className="flex min-h-12 cursor-pointer items-baseline gap-2 rounded-lg px-2 py-2.5 text-left text-lg hover:bg-surface-hover"
        >
          <span className="font-bold text-text-primary">{c.title}</span>
          <span aria-hidden="true" className="min-w-4 flex-1 border-b-2 border-dotted border-border-strong" />
          <span className="text-text-secondary tabular-nums">{c.note}</span>
        </button>
      ))}
    </nav>
  );
}

function ColoringPageView({
  page,
  stickers,
  artbook,
  onColor,
}: { page: ColoringPage } & Pick<ViewProps, "stickers" | "artbook" | "onColor">) {
  const got = stickers.filter((s) => s.unlocked).length;
  const open = got >= page.need;
  const art = artbook[page.id];
  const painted = Object.keys(art?.fills ?? {}).length;
  const total = regionCount(page);
  return (
    <div className="flex h-full flex-col gap-4">
      <h2 className="text-2xl font-extrabold text-text-primary">{page.title}</h2>
      {open ? (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => onColor(page.id)}
          className="cursor-pointer overflow-hidden rounded-lg border-2 border-border-strong"
        >
          <ColoringArt page={page} art={art} />
        </button>
      ) : (
        <div className="relative overflow-hidden rounded-lg border-2 border-dashed border-border-strong">
          <div aria-hidden="true" className="opacity-25">
            <ColoringArt page={page} />
          </div>
          <Lock className="absolute inset-0 m-auto h-14 w-14 text-black" />
        </div>
      )}
      {open ? (
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
          <span className="text-base text-text-secondary tabular-nums">
            {art?.done ? "Рисунок закончен" : `Закрашено ${painted} из ${total}`}
          </span>
          <button
            type="button"
            onClick={() => onColor(page.id)}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 text-lg font-bold text-white hover:bg-accent-hover"
          >
            <Paintbrush className="h-5 w-5" />
            {painted > 0 ? "Продолжить" : "Раскрасить"}
          </button>
        </div>
      ) : (
        <p className="mt-auto text-lg text-text-secondary">
          Откроется, когда наклеек будет {page.need}. Сейчас {got}.
        </p>
      )}
    </div>
  );
}

function PageContent({ data, ...view }: { data: BookPage | undefined } & ViewProps): ReactNode {
  switch (data?.kind) {
    case "cover":
      return <CoverPage stickers={view.stickers} />;
    case "contents":
      return <ContentsPage chapters={view.chapters} onGo={view.onGo} />;
    case "stickers":
      return (
        <>
          <h2 className={cn("mb-4 text-2xl font-extrabold text-text-primary", view.sameChapter && "invisible")}>{data.title}</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-5 min-[480px]:grid-cols-3">
            {data.items.map((s, i) => (
              <Slot key={s.id} sticker={s} index={data.part * PER_PAGE + i} />
            ))}
          </ul>
        </>
      );
    case "coloring":
      return <ColoringPageView page={data.page} stickers={view.stickers} artbook={view.artbook} onColor={view.onColor} />;
    case "end":
      return (
        <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
          <img src="/stickers/meme_frog_ok.svg" alt="" className="h-32 w-32" />
          <p className="text-2xl font-extrabold text-text-primary">Ты долистал до конца!</p>
        </div>
      );
    default:
      return null;
  }
}

interface StickerBookProps {
  stickers: readonly Sticker[];
  coloring: readonly ColoringPage[];
  /** Открытая страница и наклейка, на которой надо открыть книгу. */
  page: number;
  stickerId: string | null;
  onPage: (page: number) => void;
  onColor: (id: string) => void;
}

/** Настоящая книга: страницы переворачиваются, на компьютере видно сразу две. */
export function StickerBook({ stickers, coloring, page, stickerId, onPage, onColor }: StickerBookProps) {
  const artbook = useSessionStore((s) => s.artbook);
  const wide = useSyncExternalStore(WIDE.subscribe, WIDE.get);
  const calm = useSyncExternalStore(CALM.subscribe, CALM.get);
  const { pages, chapters } = useMemo(() => buildBook(stickers, coloring, artbook), [stickers, coloring, artbook]);

  const step = wide ? 2 : 1;
  const wanted = stickerId ? pages.findIndex((p) => p.kind === "stickers" && p.items.some((s) => s.id === stickerId)) : -1;
  const target = Math.floor(Math.min(Math.max(wanted >= 0 ? wanted : page, 0), pages.length - 1) / step) * step;

  /** Что лежит открытым сейчас и куда летит лист. */
  const [open, setOpen] = useState(target);
  const [flip, setFlip] = useState<{ from: number; to: number } | null>(null);
  const shown = Math.floor(Math.min(open, pages.length - 1) / step) * step;
  if (!flip && shown !== target) {
    if (calm) setOpen(target);
    else setFlip({ from: shown, to: target });
  }

  useEffect(() => {
    if (!flip) return;
    soundSynth.playPage();
    const id = window.setTimeout(() => {
      setOpen(flip.to);
      setFlip(null);
    }, FLIP_MS);
    return () => window.clearTimeout(id);
  }, [flip]);

  const bookRef = useRef<HTMLDivElement>(null);
  // Адрес меняется не мгновенно, поэтому быстрые нажатия считаем от последнего, а не от показанного
  const pending = useRef(target);
  useEffect(() => {
    pending.current = target;
  }, [target]);
  const go = (to: number) => {
    if (to < 0 || to >= pages.length) return;
    pending.current = to;
    onPage(to);
    // Новую страницу читают сверху
    const book = bookRef.current;
    if (!wide && book && book.getBoundingClientRect().top < 0) book.scrollIntoView({ block: "start" });
  };
  const turn = (dir: 1 | -1) => go(pending.current + dir * step);
  const turnRef = useRef(turn);
  useEffect(() => {
    turnRef.current = turn;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      if ((e.target as HTMLElement).closest?.("input, textarea, select")) return;
      if (e.key === "ArrowRight") turnRef.current(1);
      if (e.key === "ArrowLeft") turnRef.current(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchEnd = (e: TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = e.changedTouches[0].clientX - from.x;
    const dy = e.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    turn(dx < 0 ? 1 : -1);
  };

  const view: ViewProps = { stickers, chapters, artbook, onGo: go, onColor };
  const sheet = (index: number, side: "left" | "right", className?: string) => {
    const data = pages[index];
    const mate = wide && side === "right" ? pages[index - 1] : undefined;
    const sameChapter = data?.kind === "stickers" && mate?.kind === "stickers" && data.chapter === mate.chapter;
    return (
      <div className={cn("book-page", className)} data-side={wide ? side : "single"}>
        <div className="flex-1">
          <PageContent data={data} sameChapter={sameChapter} {...view} />
        </div>
        <span className="book-number">{index + 1}</span>
      </div>
    );
  };

  const forward = flip !== null && flip.to > flip.from;
  // Под летящим листом уже лежит новая страница, а с другой стороны ещё старая
  const left = flip && !forward ? flip.to : (flip?.from ?? shown);
  const right = flip && forward ? flip.to : (flip?.from ?? shown);
  const under = flip && forward ? flip.to : (flip?.from ?? shown);

  const current = chapters.filter((c) => c.at < target + step).at(-1);
  const arrow =
    "inline-flex h-12 min-w-12 cursor-pointer items-center justify-center gap-1 rounded-xl border-2 border-border-strong bg-bg-card px-3 text-lg font-bold text-text-primary hover:bg-surface-hover disabled:cursor-default disabled:opacity-30";

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Закладки" className="hidden flex-wrap justify-center gap-1 px-4 min-[900px]:flex">
        {chapters.map((c) => (
          <button
            key={c.title}
            type="button"
            aria-pressed={c === current}
            onClick={() => go(c.at)}
            className={cn(
              "min-h-11 cursor-pointer rounded-lg px-3 text-base font-bold",
              c === current ? "bg-accent text-white" : "text-text-secondary hover:bg-surface-hover hover:text-text-primary",
            )}
          >
            {c.title}
          </button>
        ))}
      </div>

      <div
        ref={bookRef}
        className="book"
        data-wide={wide || undefined}
        onTouchStart={(e) => {
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={onTouchEnd}
      >
        {wide ? (
          <>
            {sheet(left, "left")}
            {sheet(right + 1, "right")}
          </>
        ) : (
          sheet(under, "right")
        )}
        {flip && (
          <div
            key={`${flip.from}-${flip.to}`}
            aria-hidden="true"
            inert
            className="book-leaf"
            data-dir={forward ? "forward" : "back"}
            style={{ animationDuration: `${FLIP_MS}ms` }}
          >
            {wide ? (
              <>
                {sheet((forward ? flip.from : flip.to) + 1, "right", "book-face")}
                {sheet(forward ? flip.to : flip.from, "left", "book-face book-back")}
              </>
            ) : (
              <>
                {sheet(forward ? flip.from : flip.to, "right", "book-face")}
                <div className="book-page book-face book-back" data-side="single" />
              </>
            )}
          </div>
        )}
      </div>

      <div className="order-first flex items-center justify-center gap-3 min-[900px]:order-none">
        <button type="button" onClick={() => turn(-1)} disabled={target === 0} className={arrow}>
          <ChevronLeft className="h-6 w-6" /> <span className="max-sm:sr-only">Назад</span>
        </button>
        <button type="button" onClick={() => go(1)} className="min-h-11 cursor-pointer rounded-lg px-3 text-base font-bold text-text-secondary hover:text-text-primary min-[900px]:hidden">
          Содержание
        </button>
        <span role="status" className="min-w-24 text-center text-base text-text-secondary tabular-nums">
          {wide ? `${target + 1} и ${target + 2}` : target + 1} из {pages.length}
        </span>
        <button type="button" onClick={() => turn(1)} disabled={target + step >= pages.length} className={arrow}>
          <span className="max-sm:sr-only">Дальше</span> <ChevronRight className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
