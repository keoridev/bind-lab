import { useEffect, useState } from "react";
import { CornerDownLeft } from "lucide-react";
import { cn } from "@/shared/lib";

interface BootKey {
  id: string;
  char: string;
  /** Смещение момента нажатия (мс) — живой ритм печати, не робот. */
  atMs: number;
  accent?: boolean;
  isEnter?: boolean;
  homing?: boolean;
}

const BOOT_KEYS: readonly BootKey[] = [
  { id: "B", char: "B", atMs: 220 },
  { id: "i", char: "i", atMs: 330 },
  { id: "n", char: "n", atMs: 425 },
  { id: "d", char: "d", atMs: 530, homing: true },
  { id: "L", char: "L", atMs: 680, accent: true, homing: true },
  { id: "a", char: "a", atMs: 780, accent: true },
  { id: "b", char: "b", atMs: 880, accent: true },
  { id: "Enter", char: "↵", atMs: 1060, isEnter: true },
];

const PRESS_HOLD_MS = 125;

export function BootLoader() {
  const [visible, setVisible] = useState(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [typedCount, setTypedCount] = useState(0);
  const [pressingIdx, setPressingIdx] = useState<number | null>(null);
  const [rippleIdx, setRippleIdx] = useState<number | null>(null);
  const [launched, setLaunched] = useState(false);

  useEffect(() => {
    if (!visible) return;

    const timers: number[] = [];

    BOOT_KEYS.forEach((key, idx) => {
      timers.push(
        window.setTimeout(() => {
          setPressingIdx(idx);
          setRippleIdx(idx);
          if (!key.isEnter) {
            setTypedCount(idx + 1);
          }
        }, key.atMs)
      );

      timers.push(
        window.setTimeout(() => {
          setPressingIdx((cur) => (cur === idx ? null : cur));
        }, key.atMs + PRESS_HOLD_MS)
      );
    });

    // Финальный запуск после удара по Enter
    timers.push(
      window.setTimeout(() => {
        setLaunched(true);
      }, 1260)
    );

    timers.push(
      window.setTimeout(() => {
        setVisible(false);
      }, 1680)
    );

    const handleSkip = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        setVisible(false);
      }
    };
    window.addEventListener("keydown", handleSkip);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", handleSkip);
    };
  }, [visible]);

  if (!visible) return null;

  const typedWord = BOOT_KEYS.slice(0, typedCount)
    .map((k) => k.char)
    .join("");
  const enterHit = rippleIdx === BOOT_KEYS.length - 1 || launched;

  return (
    <div
      role="status"
      aria-label="Загрузка BindLab"
      onClick={() => setVisible(false)}
      className={cn(
        "fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-bg-primary px-4 transition-all duration-400 ease-out",
        launched && "pointer-events-none opacity-0 blur-[6px]"
      )}
    >
      {/* Точечная инженерная сетка на фоне */}
      <div
        aria-hidden="true"
        className="bl-boot-grid pointer-events-none absolute inset-0"
      />

      <div
        className={cn(
          "relative z-10 flex flex-col items-center gap-7",
          launched ? "bl-boot-deck-launch" : "bl-boot-deck"
        )}
      >
        {/* Минималистичная командная строка сверху — печатает слово синхронно с клавишами */}
        <div className="flex items-center gap-2 rounded-full border border-border-subtle bg-bg-card px-4 py-1.5 font-mono text-xs shadow-card">
          <span
            className={cn(
              "h-2 w-2 rounded-full transition-colors duration-200",
              enterHit ? "bg-success" : "bg-text-faint"
            )}
          />
          <span className="text-text-faint">$</span>
          <span className="min-w-[7ch] font-semibold tracking-wide text-text-primary">
            {typedWord}
            <span className="bl-cursor-blink ml-0.5 inline-block h-3.5 w-[7px] translate-y-[2px] rounded-[1px] bg-text-primary" />
          </span>
          <span
            className={cn(
              "ml-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition-all duration-200",
              enterHit
                ? "bg-success/15 text-success opacity-100"
                : "text-text-faint opacity-60"
            )}
          >
            {enterHit ? "READY" : "BOOT"}
          </span>
        </div>

        {/* 3D-корпус механической клавиатуры */}
        <div className="relative rounded-2xl border border-border-strong bg-bg-elevated p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-4">
          {/* Верхняя техническая фаска корпуса с 2 индикаторами */}
          <div className="mb-3 flex items-center justify-between px-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-text-muted">
              BindLab · MK-01
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors duration-200",
                  typedCount > 0 ? "bg-text-primary" : "bg-border-strong"
                )}
              />
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full transition-colors duration-200",
                  enterHit ? "bg-success" : "bg-border-strong"
                )}
              />
            </div>
          </div>

          {/* Ряд клавиш в утопленных сокетах */}
          <div className="flex items-center gap-1.5 rounded-xl border border-border-subtle bg-bg-primary/90 p-2 sm:gap-2 sm:p-2.5">
            {BOOT_KEYS.map((key, idx) => {
              const isTyped = key.isEnter
                ? enterHit
                : idx < typedCount;
              const isPressing = pressingIdx === idx;
              const showRipple = rippleIdx === idx;

              return (
                <div
                  key={key.id}
                  className="relative flex items-center justify-center"
                >
                  {/* Ударная волна при нажатии */}
                  {showRipple && (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "bl-key-ripple pointer-events-none absolute inset-0 rounded-xl border-2",
                        key.isEnter ? "border-success" : "border-text-primary"
                      )}
                    />
                  )}

                  <kbd
                    className={cn(
                      "relative flex h-12 select-none items-center justify-center rounded-xl border font-mono text-lg font-bold transition-transform duration-75 sm:h-14 sm:text-xl",
                      key.isEnter ? "w-13 sm:w-16" : "w-10 sm:w-12",
                      // Не нажата ещё — спокойная утопленная тень
                      !isTyped &&
                        !isPressing &&
                        "border-border-subtle border-b-[5px] border-b-border-strong bg-bg-elevated text-text-muted",
                      // Нажата и отпущена — яркая тактильная клавиша
                      isTyped &&
                        !isPressing &&
                        !key.isEnter &&
                        "border-border-strong border-b-[5px] border-b-border-strong bg-bg-card text-text-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]",
                      // Enter после удара — зелёный статус готовности
                      isTyped &&
                        !isPressing &&
                        key.isEnter &&
                        "border-success/60 border-b-[5px] border-b-success bg-success/15 text-success",
                      // В момент физического удара вниз
                      isPressing &&
                        !key.isEnter &&
                        "translate-y-[4px] border-text-primary border-b-[1px] bg-accent text-white",
                      isPressing &&
                        key.isEnter &&
                        "translate-y-[4px] border-success border-b-[1px] bg-success text-on-success"
                    )}
                  >
                    {key.isEnter ? (
                      <CornerDownLeft className="h-5 w-5 stroke-[2.5]" />
                    ) : (
                      <span>{key.char}</span>
                    )}

                    {/* Тактильные насечки на F/J (d/L) */}
                    {key.homing && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute bottom-1.5 h-[2px] w-3 rounded-full transition-opacity",
                          isPressing
                            ? "bg-white/80 opacity-100"
                            : isTyped
                              ? "bg-text-muted opacity-90"
                              : "opacity-30 bg-text-faint"
                        )}
                      />
                    )}
                  </kbd>
                </div>
              );
            })}
          </div>
        </div>

        <span className="font-mono text-[11px] text-text-faint">
          кликните или нажмите любую клавишу, чтобы пропустить
        </span>
      </div>
    </div>
  );
}
