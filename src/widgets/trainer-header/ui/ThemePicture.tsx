import type { ThemePreset } from "@/shared/lib";
import { scribble } from "@/shared/ui";

const FRAME =
  "M5 8 C32 3 98 5 125 6 C129 24 128 52 125 70 C94 74 36 74 6 71 C2 52 2 28 5 8Z";
const MARK = scribble(1, { left: 80, right: 112, top: 52, bottom: 56 }, 8);

/** Страничка сайта в цветах темы, набросанная от руки. */
export function ThemePicture({
  swatches,
  grid = false,
}: {
  swatches: ThemePreset["swatches"];
  grid?: boolean;
}) {
  const { bg, header, accent, text } = swatches;
  return (
    <svg viewBox="0 0 130 78" aria-hidden="true" className="h-auto w-full">
      <path d={FRAME} fill={bg} />
      {grid && (
        <path
          d="M20 24V70 M35 24V70 M50 24V70 M65 24V70 M80 24V70 M95 24V70 M110 24V70 M5 37H125 M5 52H125"
          stroke="#cfdcf0"
          strokeWidth="1.2"
        />
      )}
      <path
        d="M5 8 C32 3 98 5 125 6 C127 12 127 17 127 23 C90 25 40 22 4 24 C3 18 4 13 5 8Z"
        fill={header}
      />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 38 C30 35 50 39 68 36" stroke={text} strokeWidth="4.5" />
        <path
          d="M16 49 C26 47 36 50 46 48 M16 59 C30 57 44 61 56 58"
          stroke={text}
          strokeWidth="2.6"
        />
        <path d={MARK} stroke={accent} strokeWidth="6" />
        <path d={FRAME} stroke="var(--bl-border-strong)" strokeWidth="2.4" />
      </g>
    </svg>
  );
}
