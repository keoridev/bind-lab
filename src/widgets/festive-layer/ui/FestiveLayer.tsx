import { useEffect, useState } from "react";
import { cn, isNewYearSeason, useFestiveEffects } from "@/shared/lib";
import { SantaSleigh } from "./SantaSleigh";

/** Снежинки: через одну белая и красная. Разброс постоянный, чтобы не прыгал при перерисовке. */
const FLAKES = Array.from({ length: 36 }, (_, i) => ({
  left: `${(i * 61) % 100}%`,
  size: 5 + (i % 4) * 2,
  red: i % 2 === 1,
  duration: `${11 + ((i * 7) % 9)}s`,
  delay: `-${(i * 5) % 20}s`,
}));

/** Столько снег остаётся бледным после последней нажатой клавиши. */
const TYPING_QUIET_MS = 2500;
const FIRST_SANTA_MS = 12_000;
const SANTA_EVERY_MS = 75_000;
/** Ребёнок печатает — Санта подождёт и попробует снова. */
const SANTA_RETRY_MS = 5_000;

/** Снег и пролетающий Санта поверх сайта. Клики проходят насквозь. */
export function FestiveLayer() {
  const { enabled } = useFestiveEffects();
  if (!enabled || !isNewYearSeason()) return null;
  return <Snowfall />;
}

function Snowfall() {
  const [typing, setTyping] = useState(false);
  const [santa, setSanta] = useState(false);

  useEffect(() => {
    let lastKeyAt = -Infinity;
    let quietTimer = 0;
    let santaTimer = 0;

    const onKey = () => {
      lastKeyAt = performance.now();
      setTyping(true);
      window.clearTimeout(quietTimer);
      quietTimer = window.setTimeout(() => setTyping(false), TYPING_QUIET_MS);
    };
    const launch = () => {
      if (performance.now() - lastKeyAt < TYPING_QUIET_MS) {
        santaTimer = window.setTimeout(launch, SANTA_RETRY_MS);
        return;
      }
      setSanta(true);
      santaTimer = window.setTimeout(launch, SANTA_EVERY_MS);
    };

    santaTimer = window.setTimeout(launch, FIRST_SANTA_MS);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.clearTimeout(quietTimer);
      window.clearTimeout(santaTimer);
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-festive=""
      className={cn("festive-layer", typing && "festive-quiet")}
    >
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={cn("festive-flake", f.red && "festive-flake-red")}
          style={{
            left: f.left,
            width: f.size,
            height: f.size,
            animationDuration: f.duration,
            animationDelay: f.delay,
          }}
        />
      ))}
      {santa && (
        <div className="festive-santa" onAnimationEnd={() => setSanta(false)}>
          <SantaSleigh />
        </div>
      )}
    </div>
  );
}
