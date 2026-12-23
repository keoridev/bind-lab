import { useEffect, useState, type CSSProperties } from "react";
import { cn, isNewYearSeason } from "@/shared/lib";

/** Название сайта висит на проводе: буква — лампочка. */
const BULBS = [
  { char: "B", color: "#ffa02e" },
  { char: "i", color: "#ff6a63" },
  { char: "n", color: "#5fdc8f" },
  { char: "d", color: "#ffd84d" },
  { char: "L", color: "#ffa02e" },
  { char: "a", color: "#ff6a63" },
  { char: "b", color: "#5fdc8f" },
] as const;

/** Провод провисает к середине, лампочки висят по дуге. */
const bulbY = (i: number) => 34 - 2.6 * (i - 3) ** 2;

const SNOW = Array.from({ length: 28 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  size: 3 + (i % 3) * 2,
  duration: `${6 + ((i * 7) % 6)}s`,
  delay: `-${(i * 5) % 11}s`,
}));

const LIGHT_STEP_MS = 120;
const LEAVE_AT_MS = 2100;
const LEAVE_MS = 260;

/** Заставку показываем один раз за вкладку, а не при каждом обновлении страницы. */
const SEEN_KEY = "bindlab-boot-seen";

function shouldShow(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  try {
    return sessionStorage.getItem(SEEN_KEY) !== "1";
  } catch {
    return true;
  }
}

export function BootLoader() {
  const [visible, setVisible] = useState(shouldShow);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      // приватный режим: заставка просто покажется снова
    }

    const leave = window.setTimeout(() => setLeaving(true), LEAVE_AT_MS);
    const hide = window.setTimeout(() => setVisible(false), LEAVE_AT_MS + LEAVE_MS);

    // Клавиша пропускает заставку и не попадает в урок как первая буква
    const skip = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setVisible(false);
    };
    window.addEventListener("keydown", skip, true);

    return () => {
      window.clearTimeout(leave);
      window.clearTimeout(hide);
      window.removeEventListener("keydown", skip, true);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="BindLab открывается"
      onClick={() => setVisible(false)}
      className={cn(
        "fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-8 overflow-hidden px-4 boot-screen transition duration-250 ease-in",
        leaving && "opacity-0"
      )}
    >
      <div aria-hidden="true">
        {SNOW.map((f, i) => (
          <span
            key={i}
            className="boot-snow"
            style={{
              left: f.left,
              width: f.size,
              height: f.size,
              animationDuration: f.duration,
              animationDelay: f.delay,
            }}
          />
        ))}
      </div>

      <svg viewBox="0 0 420 120" aria-hidden="true" className="relative w-full max-w-[44rem]">
        <path d="M0 4 Q210 58 420 4" fill="none" stroke="#6f9d88" strokeWidth="2.5" />
        {BULBS.map(({ char, color }, i) => {
          const delay = `${200 + i * LIGHT_STEP_MS}ms`;
          return (
            <g key={i} transform={`translate(${48 + i * 54} ${bulbY(i)})`}>
              <rect x="-7" y="-5" width="14" height="13" rx="2" fill="#6f9d88" />
              <path
                className="boot-bulb"
                d="M0 6 C16 12 24 24 21 38 C18 52 8 60 0 66 C-8 60 -18 52 -21 38 C-24 24 -16 12 0 6Z"
                style={{ "--bulb": color, animationDelay: delay } as CSSProperties}
              />
              <text
                className="boot-letter"
                y="45"
                textAnchor="middle"
                fontSize="29"
                fontWeight="800"
                style={{ animationDelay: delay }}
              >
                {char}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="boot-hello relative text-center">
        <p className="text-3xl font-extrabold">{isNewYearSeason() ? "С Новым годом!" : "Привет!"}</p>
        <p className="mt-1 text-lg">
          Нажми любую клавишу, чтобы начать
        </p>
      </div>
    </div>
  );
}
