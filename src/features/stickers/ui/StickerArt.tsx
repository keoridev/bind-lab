import type { Sticker } from "@/entities/session";
import { cn } from "@/shared/lib";

/** Наклейка с белым краем, как вырезанная. Неполученная — только силуэт. */
export function StickerArt({ sticker, className }: { sticker: Sticker; className?: string }) {
  return (
    <span className={cn("sticker", className)} data-rank={sticker.rank} data-locked={!sticker.unlocked || undefined}>
      <img src={`/stickers/${sticker.id}.svg`} alt="" width={96} height={96} draggable={false} />
      {sticker.unlocked && sticker.rank === "legend" && (
        <span
          aria-hidden="true"
          className="sticker-shine"
          style={{ maskImage: `url(/stickers/${sticker.id}.svg)`, WebkitMaskImage: `url(/stickers/${sticker.id}.svg)` }}
        />
      )}
    </span>
  );
}
