import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { type Sticker, useSessionStore } from "@/entities/session";
import { ROUTES } from "@/shared/config";
import { bigParty, burst, cn, shouldAskProfile, soundSynth } from "@/shared/lib";
import { useStickers } from "../model/useStickers";
import { StickerArt } from "./StickerArt";

/** За один урок может открыться сразу несколько: ждём и показываем вместе. */
const COLLECT_MS = 700;
const SHOW_MS = 6000;
/** Больше на карточке не помещается, остальное видно в книге. */
const FAN = 3;

function countLabel(n: number): string {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return `${n} новая наклейка!`;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return `${n} новые наклейки!`;
  return `${n} новых наклеек!`;
}

/** Праздник новой наклейки. Фокус не забирает: ребёнок может печатать дальше. */
export function StickerParty({ onOpenAlbum }: { onOpenAlbum: (stickerId: string) => void }) {
  const stickers = useStickers();
  const seen = useSessionStore((s) => s.seenStickers);
  const markSeen = useSessionStore((s) => s.markStickersSeen);
  const [shown, setShown] = useState<Sticker[]>([]);

  const fresh = useMemo(() => stickers.filter((s) => s.unlocked && !seen.includes(s.id)), [stickers, seen]);

  useEffect(() => {
    if (fresh.length === 0 || shown.length > 0) return;
    const id = window.setInterval(() => {
      // На заставке, в админке и пока не выбран ученик праздновать рано
      if (
        document.querySelector(".boot-screen") ||
        window.location.pathname.startsWith(ROUTES.ADMIN) ||
        shouldAskProfile()
      ) {
        return;
      }
      setShown(fresh);
      markSeen(fresh.map((s) => s.id));
      soundSynth.playFanfare();
      if (fresh.some((s) => s.rank === "legend")) bigParty();
      else burst(0.5, 0.2, 80);
    }, COLLECT_MS);
    return () => window.clearInterval(id);
  }, [fresh, shown.length, markSeen]);

  useEffect(() => {
    if (shown.length === 0) return;
    const id = window.setTimeout(() => setShown([]), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [shown]);

  const best = [...shown].sort((a, b) => rankOf(b) - rankOf(a)).slice(0, FAN);
  const one = shown.length === 1 ? shown[0] : null;

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
      {shown.length > 0 && (
        <div className="sticker-card pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl border-2 border-accent bg-bg-card py-2 pr-2 pl-3">
          <button
            type="button"
            // Щелчок мышью не должен уводить курсор из поля, где печатают
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setShown([]);
              onOpenAlbum(best[0].id);
            }}
            className="flex min-w-0 cursor-pointer items-center gap-4 text-left"
          >
            <span className="flex shrink-0">
              {best.map((s, i) => (
                <span key={s.id} className={cn("sticker-slap", i > 0 && "-ml-10 hidden sm:block")} style={{ animationDelay: `${i * 160}ms`, rotate: `${(i - (best.length - 1) / 2) * 9}deg` }}>
                  <StickerArt sticker={s} />
                </span>
              ))}
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-extrabold text-text-primary">
                {one ? one.title : countLabel(shown.length)}
              </span>
              <span className="block text-base text-text-secondary">
                {one ? "Новая наклейка в книге!" : best.map((s) => s.title).join(", ") + (shown.length > FAN ? ` и ещё ${shown.length - FAN}` : "")}
              </span>
              <span className="mt-0.5 block text-base font-bold text-accent-soft">Открыть книгу</span>
            </span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShown([])}
            aria-label="Закрыть"
            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center self-start rounded-lg text-text-secondary hover:bg-surface-hover hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}

function rankOf(s: Sticker): number {
  return { common: 0, rare: 1, legend: 2 }[s.rank];
}
