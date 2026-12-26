import { memo, type ReactNode, type Ref, useId } from "react";
import type { ArtPage } from "@/entities/session";
import { cn } from "@/shared/lib";
import { type ColoringPage, PAGE_H, PAGE_W, paintById, STICKER_EDGE, STICKER_SIZE } from "../model/coloring";

const INK = "#2b2b2b";

/** Особые краски: горошек, радуга, космос и золото. */
function SpecialPaints({ prefix }: { prefix: string }) {
  return (
    <defs>
      <linearGradient id={`${prefix}gold`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#ffe89a" />
        <stop offset=".35" stopColor="#f2b01e" />
        <stop offset=".5" stopColor="#fff3c4" />
        <stop offset=".65" stopColor="#f2b01e" />
        <stop offset="1" stopColor="#c47f00" />
      </linearGradient>
      <linearGradient id={`${prefix}rainbow`} x1="0" y1="0" x2="1" y2="0.6">
        {["#f8312f", "#ff8a1f", "#ffd234", "#26b34b", "#2f7de1", "#8b5cf6"].map((c, i) => (
          <stop key={c} offset={i / 5} stopColor={c} />
        ))}
      </linearGradient>
      <pattern id={`${prefix}dots`} width="4" height="4" patternUnits="userSpaceOnUse">
        <rect width="4" height="4" fill="#ff8fc0" />
        <circle cx="1" cy="1" r=".7" fill="#fff" />
        <circle cx="3" cy="3" r=".7" fill="#fff" />
      </pattern>
      <pattern id={`${prefix}space`} width="9" height="9" patternUnits="userSpaceOnUse">
        <rect width="9" height="9" fill="#2a2160" />
        <circle cx="2" cy="2" r=".45" fill="#fff" />
        <circle cx="6.500" cy="4.500" r=".3" fill="#ffd234" />
        <circle cx="4" cy="7.500" r=".35" fill="#8fd6ff" />
        <circle cx="8" cy="1" r=".25" fill="#fff" />
      </pattern>
    </defs>
  );
}

interface ColoringArtProps {
  page: ColoringPage;
  art?: Pick<ArtPage, "fills" | "stickers">;
  /** Показать цвета образца. */
  sample?: boolean;
  onFill?: (region: number) => void;
  svgRef?: Ref<SVGSVGElement>;
  className?: string;
  /** Наклейки, которые можно двигать, рисует тот, кто их двигает. */
  children?: ReactNode;
}

const Shapes = memo(function Shapes({
  page,
  fills,
  sample,
  onFill,
  prefix,
}: Pick<ColoringArtProps, "page" | "sample" | "onFill"> & { fills?: ArtPage["fills"]; prefix: string }) {
  let region = -1;
  return page.layers.map((layer, li) => (
    <g key={li} transform={layer.t || undefined}>
      {layer.p.map((s, i) => {
        if (s.l) {
          return <path key={i} d={s.d} transform={s.t} fill="none" stroke={INK} strokeWidth={s.l} strokeLinecap="round" pointerEvents="none" />;
        }
        if (!s.c) {
          return <path key={i} d={s.d} transform={s.t} fill={s.k ? INK : "#fff"} stroke={INK} strokeWidth={s.o} pointerEvents="none" />;
        }
        region += 1;
        const n = region;
        const paint = paintById.get(fills?.[n] ?? -1);
        const fill = sample ? s.c : paint?.special ? `url(#${prefix}${paint.special})` : (paint?.color ?? "#fff");
        return (
          <path
            key={i}
            d={s.d}
            transform={s.t}
            fill={fill}
            stroke={INK}
            strokeWidth={s.o}
            data-region={n}
            {...(onFill && {
              role: "button",
              tabIndex: 0,
              "aria-label": `Часть рисунка ${n + 1}${paint ? `, ${paint.name.toLowerCase()} краска` : ", не закрашена"}`,
              className: "coloring-region",
              onClick: () => onFill(n),
              onKeyDown: (e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                onFill(n);
              },
            })}
          />
        );
      })}
    </g>
  ));
});

/** Раскраска: контур, закрашенные части и приклеенные наклейки. */
export function ColoringArt({ page, art, sample, onFill, svgRef, className, children }: ColoringArtProps) {
  const prefix = `p${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${PAGE_W} ${PAGE_H}`}
      strokeLinejoin="round"
      role={onFill ? "group" : "img"}
      aria-label={`${sample ? "Образец" : "Раскраска"}: ${page.title}`}
      className={cn("block w-full bg-white", className)}
    >
      <SpecialPaints prefix={prefix} />
      <Shapes page={page} fills={art?.fills} sample={sample} onFill={onFill} prefix={prefix} />
      {children ??
        art?.stickers.map((p, i) => (
          <image
            key={i}
            href={`/stickers/${p.id}.svg`}
            width={STICKER_SIZE}
            height={STICKER_SIZE}
            transform={`translate(${p.x} ${p.y}) rotate(${p.r}) scale(${p.s}) translate(${-STICKER_SIZE / 2} ${-STICKER_SIZE / 2})`}
            style={STICKER_EDGE}
          />
        ))}
    </svg>
  );
}
