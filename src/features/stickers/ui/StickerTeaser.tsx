import { useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib";
import { useStickers } from "../model/useStickers";
import { StickerArt } from "./StickerArt";

/** Дорожка в альбом: последние наклейки и та, до которой осталось меньше всего. */
export function StickerTeaser({ onOpen }: { onOpen: () => void }) {
  const stickers = useStickers();
  const seen = useSessionStore((s) => s.seenStickers);
  const got = stickers.filter((s) => s.unlocked);
  const byNewest = [...got].sort((a, b) => seen.indexOf(b.id) - seen.indexOf(a.id));
  const next = stickers
    .filter((s) => !s.unlocked)
    .sort((a, b) => b.value / b.goal - a.value / a.goal)[0];
  const shown = got.length > 0 ? byNewest.slice(0, 3) : next ? [next] : [];

  return (
    <button
      type="button"
      onClick={onOpen}
      className="mt-6 flex w-full cursor-pointer items-center gap-4 rounded-xl bg-bg-card px-4 py-3 text-left transition-colors hover:bg-surface-hover"
    >
      <span className="flex shrink-0" aria-hidden="true">
        {shown.map((s, i) => (
          <span key={s.id} className={cn(i > 0 && "-ml-4")} style={{ rotate: `${(i - (shown.length - 1) / 2) * 9}deg` }}>
            <StickerArt sticker={s} className="sticker-small" />
          </span>
        ))}
      </span>
      <span className="min-w-0">
        <span className="block text-lg font-bold text-text-primary">
          Альбом наклеек: {got.length} из {stickers.length}
        </span>
        {next && (
          <span className="block text-base text-text-secondary">
            Следующая: «{next.title}». {next.how}
            {next.goal > 1 && next.value > 0 ? `, уже ${next.value}` : ""}
          </span>
        )}
      </span>
    </button>
  );
}
