import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { type Sticker, STICKER_PAGES } from "@/entities/session";
import { burst, soundSynth } from "@/shared/lib";
import { useStickers } from "../model/useStickers";
import { StickerArt } from "./StickerArt";

/** Наклейки приклеены чуть криво, но всегда одинаково. */
const TILTS = [-5, 4, -2, 6, -4, 3];

function Slot({ sticker, index }: { sticker: Sticker; index: number }) {
  // Новый key перезапускает анимацию
  const [taps, setTaps] = useState(0);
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
    <li className="flex flex-col items-center gap-1.5 text-center">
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
      <span className="text-base leading-tight font-bold text-text-primary">{sticker.title}</span>
      <span className="text-sm leading-snug text-text-secondary">{sticker.how}</span>
      {!sticker.unlocked && sticker.goal > 1 && (
        <span className="mt-auto w-full max-w-28 pt-1">
          <span className="block h-1.5 overflow-hidden rounded-full bg-surface-hover">
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${Math.round((sticker.value / sticker.goal) * 100)}%` }}
            />
          </span>
          <span className="mt-0.5 block text-sm text-text-secondary tabular-nums">
            {sticker.value} из {sticker.goal}
          </span>
        </span>
      )}
    </li>
  );
}

/** Альбом наклеек: сразу видно, что уже есть и что сделать для следующей. */
export function StickerAlbum() {
  const stickers = useStickers();
  const { hash } = useLocation();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (hash === "#stickers") ref.current?.scrollIntoView({ block: "start" });
  }, [hash]);

  const got = stickers.filter((s) => s.unlocked).length;
  return (
    <section ref={ref} id="stickers" aria-labelledby="stickers-title" className="scroll-mt-20 rounded-xl border border-border-subtle bg-bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="stickers-title" className="text-2xl font-extrabold text-text-primary">
          Альбом наклеек
        </h2>
        <span className="text-base text-text-secondary tabular-nums">
          Собрано {got} из {stickers.length}
        </span>
      </div>
      {STICKER_PAGES.map((page) => {
        const items = stickers.filter((s) => s.page === page.id);
        return (
          <div key={page.id} className="mt-6">
            <h3 className="border-b border-border-subtle pb-2 text-lg font-bold text-text-primary">{page.title}</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-4 lg:grid-cols-5">
              {items.map((s, i) => (
                <Slot key={s.id} sticker={s} index={i} />
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
