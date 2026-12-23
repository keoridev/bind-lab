import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "@/shared/lib";

/** Буквы названия и цвет клавиши (как зоны пальцев на экранной клавиатуре). */
const KEYS = [
  { char: "B", color: "#ff9c9c" },
  { char: "i", color: "#ffb673" },
  { char: "n", color: "#ffd84d" },
  { char: "d", color: "#83dd9b" },
  { char: "L", color: "#74d6e8" },
  { char: "a", color: "#8fbcff" },
  { char: "b", color: "#f7a3cd" },
] as const;

const KEY_STEP_MS = 85;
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

const keyStyle = (color: string, delayMs: number) =>
  ({ "--boot-key": color, animationDelay: `${delayMs}ms` }) as CSSProperties;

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
        "fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-10 bg-bg-primary px-4 transition duration-250 ease-in",
        leaving && "scale-105 opacity-0"
      )}
    >
      <div aria-hidden="true" className="flex w-full max-w-[34rem] flex-col gap-6">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {KEYS.map(({ char, color }, i) => (
            <span
              key={i}
              className="boot-key flex aspect-square items-center justify-center text-3xl font-black sm:text-5xl"
              style={keyStyle(color, i * KEY_STEP_MS)}
            >
              {char}
            </span>
          ))}
        </div>

        {/* Пробел — самая длинная клавиша, она и здоровается */}
        <div
          className="boot-key mx-auto flex h-16 w-4/5 items-center justify-center sm:h-20"
          style={keyStyle("#ffffff", KEYS.length * KEY_STEP_MS + 60)}
        >
          <svg viewBox="0 0 80 40" className="h-12 sm:h-16">
            <circle className="boot-eye" cx="24" cy="15" r="4.5" fill="#12284a" />
            <circle className="boot-eye" cx="56" cy="15" r="4.5" fill="#12284a" />
            <path
              d="M30 24 Q40 35 50 24"
              fill="none"
              stroke="#12284a"
              strokeWidth="4"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <div className="boot-hello text-center">
        <p className="text-3xl font-extrabold text-text-primary">Привет!</p>
        <p className="mt-1 text-lg text-text-secondary">
          Нажми любую клавишу, чтобы начать
        </p>
      </div>
    </div>
  );
}
