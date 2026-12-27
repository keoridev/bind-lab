import { type PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { cn, soundSynth } from "@/shared/lib";
import { catchSnow, SNOW_POINTS, type SnowKind, type SnowTarget, startSnow } from "../model/snow";
import type { GameProps } from "./gameProps";

const DOUBLE_MS = 600;
const LINE = { stroke: "var(--toy-line)", strokeWidth: 2, strokeLinejoin: "round" } as const;
const NAMES: Record<SnowKind, string> = { flake: "Снежинка", gift: "Подарок", ball: "Шарик" };

function Picture({ kind }: { kind: SnowKind }) {
  if (kind === "flake") {
    return (
      <svg viewBox="-32 -32 64 64" className="h-full w-full" aria-hidden="true">
        <circle r="30" fill="#e3f1fb" stroke="#2f80ed" strokeWidth="2" />
        {[0, 60, 120].map((a) => (
          <path key={a} transform={`rotate(${a})`} d="M0 -23V23M-6 -19L0 -13L6 -19M-6 19L0 13L6 19" fill="none" stroke="#1f5fb8" strokeWidth="4" strokeLinecap="round" />
        ))}
      </svg>
    );
  }
  if (kind === "gift") {
    return (
      <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
        <rect x="8" y="26" width="48" height="33" rx="3" fill="var(--toy-red)" {...LINE} />
        <rect x="5" y="17" width="54" height="13" rx="3" fill="var(--toy-red)" {...LINE} />
        <path d="M27 17h10v42H27z" fill="var(--toy-gold)" />
        <path d="M32 17C22 17 15 11 19 6S31 8 32 17C33 8 41 1 45 6S42 17 32 17Z" fill="var(--toy-gold)" {...LINE} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <rect x="26" y="4" width="12" height="9" rx="2" fill="var(--toy-gold)" {...LINE} />
      <circle cx="32" cy="36" r="24" fill="var(--toy-gold)" {...LINE} />
      <path d="M9 31Q32 42 55 31V41Q32 52 9 41Z" fill="var(--toy-red)" />
    </svg>
  );
}

function Sack() {
  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden="true">
      <path d="M36 34Q4 72 14 104Q18 116 34 116H126Q142 116 146 104Q156 72 124 34Z" fill="var(--toy-red)" {...LINE} />
      <path d="M30 22Q80 40 130 22L124 38Q80 54 36 38Z" fill="#fff" {...LINE} />
      <path d="M80 62l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="var(--toy-gold)" />
    </svg>
  );
}

export function SnowGame({ saved, onProgress }: GameProps<null>) {
  const [targets, setTargets] = useState(() => startSnow(Math.random));
  const [score, setScore] = useState(saved?.score ?? 0);
  const [opening, setOpening] = useState(-1);
  const [over, setOver] = useState(false);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string }[]>([]);
  const fieldRef = useRef<HTMLDivElement>(null);
  const sackRef = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const drag = useRef<{ x: number; y: number } | null>(null);
  // Без анимаций снежинки стоят на месте
  const [still] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

  const win = (t: SnowTarget, node: HTMLElement) => {
    const field = fieldRef.current?.getBoundingClientRect();
    const box = node.getBoundingClientRect();
    const points = SNOW_POINTS[t.kind];
    if (field) {
      setPops((list) => [
        ...list.slice(-8),
        { id: t.id, x: box.left + box.width / 2 - field.left, y: box.top - field.top, text: `+${points}` },
      ]);
    }
    setTargets((list) => catchSnow(list, t.id, Math.random));
    setScore(score + points);
    onProgress(score + points, null);
    soundSynth.playPop(points * 3);
  };

  const click = (t: SnowTarget, node: HTMLElement, now: number) => {
    if (t.kind === "flake") win(t, node);
    else if (t.kind === "gift") {
      if (opening === t.id && now - openedAt.current <= DOUBLE_MS) {
        setOpening(-1);
        win(t, node);
      } else {
        openedAt.current = now;
        setOpening(t.id);
      }
    }
  };

  const aboveSack = (e: ReactPointerEvent) => {
    const box = sackRef.current?.getBoundingClientRect();
    // Чуть шире самого мешка: попасть тачпадом непросто
    return Boolean(box && e.clientX > box.left - 24 && e.clientX < box.right + 24 && e.clientY > box.top - 24);
  };
  const drop = (t: SnowTarget, e: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
    if (!drag.current) return;
    drag.current = null;
    setOver(false);
    const caught = !cancelled && aboveSack(e);
    if (caught) win(t, e.currentTarget);
    e.currentTarget.style.translate = "";
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-lg">
        <p>
          Очков: <strong className="tabular-nums">{score}</strong>
        </p>
        <p className="text-text-secondary">Снежинка: щелчок. Подарок: двойной. Шарик: в мешок.</p>
      </div>
      <div
        ref={fieldRef}
        data-testid="snow-field"
        className="relative h-[clamp(320px,58vh,600px)] touch-none overflow-hidden rounded-2xl border border-border-strong bg-bg-elevated select-none [container-type:size]"
      >
        <div
          ref={sackRef}
          className={cn("absolute bottom-2 left-1/2 h-28 w-36 -translate-x-1/2 transition-transform", over && "scale-110")}
          data-testid="sack"
        >
          <Sack />
        </div>
        {targets.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-label={NAMES[t.kind]}
            data-kind={t.kind}
            onClick={(e) => click(t, e.currentTarget, e.timeStamp)}
            onDragStart={(e) => e.preventDefault()}
            onAnimationEnd={() => {
              if (t.kind === "flake") setTargets((list) => catchSnow(list, t.id, Math.random));
            }}
            onPointerDown={(e) => {
              if (t.kind !== "ball") return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (t.kind !== "ball" || !drag.current) return;
              e.currentTarget.style.translate = `${e.clientX - drag.current.x}px ${e.clientY - drag.current.y}px`;
              setOver(aboveSack(e));
            }}
            onPointerUp={(e) => drop(t, e, false)}
            onPointerCancel={(e) => drop(t, e, true)}
            style={{ left: `calc(${t.x * 100}% - 32px)`, top: `calc(${t.y * 100}% - 32px)` }}
            className={cn(
              "absolute h-16 w-16 cursor-pointer touch-none",
              t.kind === "ball" && "z-10 cursor-grab active:cursor-grabbing",
              t.kind === "flake" && !still && "snow-drift",
            )}
          >
            <span className={cn("block h-full w-full", opening === t.id && "scale-110")}>
              <Picture kind={t.kind} />
            </span>
            {opening === t.id && (
              <span className="absolute top-full left-1/2 -translate-x-1/2 rounded bg-bg-card px-1.5 text-base font-bold whitespace-nowrap">
                Ещё раз!
              </span>
            )}
          </button>
        ))}
        {pops.map((p) => (
          <span
            key={p.id}
            aria-hidden="true"
            onAnimationEnd={() => setPops((list) => list.filter((x) => x.id !== p.id))}
            className="fall-pop absolute z-20 text-3xl font-extrabold text-accent-soft"
            style={{ left: p.x, top: p.y }}
          >
            {p.text}
          </span>
        ))}
      </div>
    </div>
  );
}
