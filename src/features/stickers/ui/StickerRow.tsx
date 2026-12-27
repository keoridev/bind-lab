import { useSessionStore } from "@/entities/session";
import { cn } from "@/shared/lib";
import { useStickers } from "../model/useStickers";
import { StickerArt } from "./StickerArt";

const SHOWN = 8;
/** Наклеены вразнобой, как в настоящем дневнике. */
const TILT = [-9, 6, -4, 11, -7, 4, 9, -11];
const DROP = [0, 14, 4, 18, 2, 12, 6, 16];

/** Последние наклейки прямо на странице. Пока их мало, рядом силуэты ближайших. */
export function StickerRow({ onOpen }: { onOpen: () => void }) {
  const stickers = useStickers();
  const seen = useSessionStore((s) => s.seenStickers);
  const got = stickers.filter((s) => s.unlocked);
  const waiting = stickers
    .filter((s) => !s.unlocked)
    .sort((a, b) => b.value / b.goal - a.value / a.goal);
  const next = waiting[0];
  const newest = [...got]
    .sort((a, b) => seen.indexOf(b.id) - seen.indexOf(a.id))
    .slice(0, SHOWN);
  const shown = [
    ...newest,
    ...waiting.slice(0, Math.max(0, 4 - newest.length)),
  ];

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        aria-label="Открыть книгу наклеек"
        className="mt-4 flex w-full cursor-pointer flex-wrap gap-x-3 gap-y-1 rounded-xl pb-5 sm:gap-x-6"
      >
        {shown.map((s, i) => (
          <span
            key={s.id}
            aria-hidden="true"
            className={cn(
              "transition-transform hover:scale-110",
              i >= 6 && "max-sm:hidden",
            )}
            style={{
              rotate: `${TILT[i % TILT.length]}deg`,
              translate: `0 ${DROP[i % DROP.length]}px`,
            }}
          >
            <StickerArt sticker={s} className="max-sm:h-20 max-sm:w-20" />
          </span>
        ))}
      </button>
      <p className="mt-2 text-lg">
        В книге {got.length} из {stickers.length}.
        {next && (
          <span className="text-text-secondary">
            {" "}
            Следующая: «{next.title}». {next.how}
            {next.goal > 1 && next.value > 0 ? `, уже ${next.value}` : ""}.
          </span>
        )}
      </p>
    </>
  );
}
