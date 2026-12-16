import { useEffect, useMemo, useState } from "react";
import { Hand, Keyboard, MapPin, Sparkles } from "lucide-react";
import { cn } from "@/shared/lib";
import { getKeyInfo } from "../model/keyInfo";
import { fingerColor } from "../model/keyboardDeck";
import { FINGER_META, type TypingLayout } from "../model/typingData";
import { FingerLegend } from "./FingerLegend";
import { HandsGuide } from "./HandsGuide";
import { KeyboardDeck } from "./KeyboardDeck";
import { StatusItem, StatusStrip } from "./StatusStrip";

/** «Что за клавиша?»: нажми любую клавишу или кликни по ней на экране. */
export function KeyInfoView() {
  const [code, setCode] = useState<string | null>(null);
  const [unknown, setUnknown] = useState<{ code: string; key: string } | null>(null);
  const [layout, setLayout] = useState<TypingLayout>("RU");
  const [pressed, setPressed] = useState<Set<string>>(new Set());
  const [caps, setCaps] = useState(false);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      // Не мешаем системным сочетаниям (Ctrl/Cmd + …), остальное перехватываем
      if (!e.ctrlKey && !e.metaKey) e.preventDefault();
      setCaps(e.getModifierState("CapsLock"));
      setPressed((prev) => new Set(prev).add(e.code));
      if (getKeyInfo(e.code)) {
        setCode(e.code);
        setUnknown(null);
      } else {
        setCode(null);
        setUnknown({ code: e.code, key: e.key });
      }
    };
    const onUp = (e: KeyboardEvent) => {
      setCaps(e.getModifierState("CapsLock"));
      setPressed((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };
    const onBlur = () => setPressed(new Set());
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const info = useMemo(() => (code ? getKeyInfo(code, layout) : null), [code, layout]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">
          Нажми любую клавишу на клавиатуре или кликни по ней на экране.
        </p>
        <StatusStrip>
          <div className="flex items-center px-2">
            <div className="inline-flex rounded-lg bg-bg-primary p-0.5 text-xs">
              {(["RU", "EN"] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setLayout(l);
                  }}
                  className={cn(
                    "rounded-md px-2.5 py-1 font-semibold",
                    layout === l ? "bg-surface-hover text-text-primary" : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          <StatusItem label="Caps Lock" value={caps ? "ВКЛ" : "выкл"} tone={caps ? "success" : "muted"} />
          <StatusItem label="Последняя" value={info?.title ?? unknown?.key ?? "—"} />
        </StatusStrip>
      </div>

      <KeyboardDeck
        layout={layout}
        variant="full"
        selectedCode={code}
        pressedCodes={pressed}
        capsOn={caps}
        onSelect={(def) => {
          setCode(def.code);
          setUnknown(null);
        }}
      />

      <FingerLegend />

      {info ? (
        <section
          aria-live="polite"
          className="grid gap-4 rounded-2xl border border-border-subtle bg-bg-elevated p-5 lg:grid-cols-[1fr_320px]"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <kbd
                className="flex h-16 min-w-16 items-center justify-center rounded-xl border-2 px-4 font-mono text-2xl font-bold text-text-primary"
                style={{
                  borderColor: fingerColor(info.finger),
                  background: `color-mix(in oklab, ${fingerColor(info.finger)} 22%, var(--bl-bg-card))`,
                }}
              >
                {info.title}
              </kbd>
              {info.caps && (
                <p className="text-sm text-text-secondary">
                  Русская: <strong className="font-mono text-text-primary">{info.caps.ru.toUpperCase()}</strong>
                  {" · "}
                  Английская: <strong className="font-mono text-text-primary">{info.caps.en.toUpperCase()}</strong>
                </p>
              )}
            </div>

            <dl className="grid gap-3 text-sm">
              <div className="flex gap-3">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-text-muted">За что отвечает</dt>
                  <dd className="text-text-primary">{info.role}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-text-muted">Где находится</dt>
                  <dd className="text-text-primary">{info.where}</dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Hand className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-text-muted">Каким пальцем</dt>
                  <dd className="inline-flex items-center gap-2 text-text-primary">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: fingerColor(info.finger) }}
                    />
                    {FINGER_META[info.finger].label}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <Keyboard className="mt-0.5 h-4 w-4 shrink-0 text-accent-soft" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] uppercase tracking-wide text-text-muted">Частые сочетания</dt>
                  <dd>
                    {info.hotkeys.length === 0 ? (
                      <span className="text-text-muted">Отдельных сочетаний у этой клавиши нет.</span>
                    ) : (
                      <ul className="mt-1 flex flex-col gap-1">
                        {info.hotkeys.map((h) => (
                          <li key={h.combo} className="flex flex-wrap items-center gap-2 text-text-primary">
                            <kbd className="rounded-md border border-border-strong bg-bg-card px-2 py-0.5 font-mono text-xs font-semibold">
                              {h.combo}
                            </kbd>
                            <span className="text-text-secondary">{h.does}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-border-subtle bg-bg-card p-3">
            <HandsGuide activeFingers={[info.finger]} fingerKeys={{ [info.finger]: info.title }} />
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-border-strong bg-bg-elevated px-5 py-8 text-center text-sm text-text-secondary">
          {unknown ? (
            <>
              Этой клавиши нет на схеме: <code className="font-mono text-text-primary">{unknown.code}</code> (
              <code className="font-mono text-text-primary">{unknown.key}</code>). Попробуй другую.
            </>
          ) : (
            "Здесь появится карточка: за что отвечает клавиша, где она и каким пальцем её нажимать."
          )}
        </section>
      )}
    </div>
  );
}
