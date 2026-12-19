import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cn } from "@/shared/lib";
import {
  getCompletions,
  type CompletionItem,
  type CompletionResult,
} from "../model/completions";
import { applyEditorKey, type EditorLanguage } from "../model/editorKeys";

const LINE_HEIGHT = 20; // leading-5
const PAD = 12; // px-3 / py-3
const GUTTER = 40; // w-10
const POPUP_W = 340;
const POPUP_H = 232;

const KIND_STYLE: Record<CompletionItem["kind"], { mark: string; cls: string }> = {
  property: { mark: "P", cls: "bg-accent/20 text-accent" },
  value: { mark: "V", cls: "bg-success/20 text-success" },
  tag: { mark: "<>", cls: "bg-warning/20 text-warning" },
};

interface Popup extends CompletionResult {
  index: number;
  left: number;
  top: number;
}

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: EditorLanguage;
  readOnly?: boolean;
  /** Ctrl/Cmd + Enter */
  onSubmit?: () => void;
  ariaLabel: string;
}

/** Лёгкий редактор: номера строк, автоотступы, парные скобки и автозакрытие тегов. */
export function CodeEditor({
  value,
  onChange,
  language,
  readOnly = false,
  onSubmit,
  ariaLabel,
}: CodeEditorProps) {
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const pendingSelection = useRef<{ start: number; end: number } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);

  const lineCount = value.split("\n").length;

  // Курсор после программной правки (Tab, пары скобок) ставим сразу после обновления значения
  useLayoutEffect(() => {
    const area = areaRef.current;
    const sel = pendingSelection.current;
    if (area && sel) {
      area.setSelectionRange(sel.start, sel.end);
      pendingSelection.current = null;
    }
  }, [value]);

  const syncScroll = useCallback(() => {
    if (gutterRef.current && areaRef.current) {
      gutterRef.current.scrollTop = areaRef.current.scrollTop;
    }
  }, []);

  /** Пересчитывает подсказки для текста и позиции курсора. */
  const refreshPopup = useCallback(
    (text: string, caret: number, force = false) => {
      if (readOnly) return setPopup(null);
      const result = getCompletions(text, caret, language, force);
      if (!result) return setPopup(null);
      const before = text.slice(0, caret);
      const line = before.split("\n").length - 1;
      const col = caret - (before.lastIndexOf("\n") + 1);
      // Положение у курсора, но не за краем редактора (считаем здесь, не во время рендера)
      const area = areaRef.current;
      const box = boxRef.current;
      const charW = (measureRef.current?.getBoundingClientRect().width ?? 78) / 10;
      let left = GUTTER + PAD + col * charW - (area?.scrollLeft ?? 0);
      let top = PAD + (line + 1) * LINE_HEIGHT - (area?.scrollTop ?? 0) + 2;
      if (box) {
        left = Math.max(GUTTER, Math.min(left, box.clientWidth - POPUP_W - 8));
        if (top + POPUP_H > box.clientHeight && top - LINE_HEIGHT - POPUP_H > 0) {
          top = top - LINE_HEIGHT - POPUP_H - 4;
        }
      }
      setPopup({ ...result, index: 0, left, top });
    },
    [language, readOnly],
  );

  const accept = (item: CompletionItem) => {
    if (!popup) return;
    const next = value.slice(0, popup.from) + item.insert + value.slice(popup.to);
    const caret = popup.from + item.insert.length;
    pendingSelection.current = { start: caret, end: caret };
    onChange(next);
    // После свойства сразу предлагаем его значения (после «display: » — flex, block…)
    refreshPopup(next, caret);
    areaRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;

    // Ctrl + Пробел — вызвать подсказки вручную
    if (e.ctrlKey && e.code === "Space" && !readOnly) {
      e.preventDefault();
      refreshPopup(e.currentTarget.value, e.currentTarget.selectionStart, true);
      return;
    }
    if (popup) {
      const n = popup.items.length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const d = e.key === "ArrowDown" ? 1 : -1;
        setPopup({ ...popup, index: (popup.index + d + n) % n });
        return;
      }
      if ((e.key === "Enter" || e.key === "Tab") && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        accept(popup.items[popup.index]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setPopup(null);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End") {
        setPopup(null);
      }
    }

    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      onSubmit?.();
      return;
    }
    // Esc отпускает фокус, иначе Tab навсегда остаётся «отступом» и клавиатурой не выйти
    if (e.key === "Escape") {
      e.currentTarget.blur();
      return;
    }
    if (readOnly) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const area = e.currentTarget;
    const result = applyEditorKey(
      {
        value: area.value,
        start: area.selectionStart,
        end: area.selectionEnd,
      },
      { key: e.key, shiftKey: e.shiftKey },
      language,
    );
    if (!result) return;
    e.preventDefault();
    pendingSelection.current = { start: result.start, end: result.end };
    onChange(result.value);
    refreshPopup(result.value, result.start);
  };

  const active = popup?.items[popup.index];

  return (
    <div ref={boxRef} className="relative flex min-h-0 flex-1 flex-col">
    {/* Невидимая линейка: по ней считаем ширину символа для положения подсказок */}
    <span
      ref={measureRef}
      aria-hidden="true"
      className="pointer-events-none invisible absolute font-mono text-[13px]"
    >
      MMMMMMMMMM
    </span>
    <div
      className={cn(
        "flex h-[clamp(320px,50vh,560px)] min-h-0 flex-1 overflow-hidden rounded-lg border bg-bg-primary font-mono text-[13px] leading-5",
        readOnly
          ? "border-border-subtle/60"
          : "border-border-subtle focus-within:border-accent",
      )}
    >
      <div
        ref={gutterRef}
        aria-hidden="true"
        className="w-10 shrink-0 select-none overflow-hidden border-r border-border-subtle bg-bg-elevated py-3 pr-2 text-right text-text-faint"
      >
        {Array.from({ length: lineCount }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        ref={areaRef}
        value={value}
        readOnly={readOnly}
        aria-label={ariaLabel}
        aria-readonly={readOnly}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        wrap="off"
        onChange={(e) => {
          onChange(e.target.value);
          refreshPopup(e.target.value, e.target.selectionStart);
        }}
        onKeyDown={handleKeyDown}
        onScroll={() => {
          syncScroll();
          setPopup(null);
        }}
        onBlur={() => setPopup(null)}
        onClick={() => setPopup(null)}
        aria-autocomplete="list"
        aria-expanded={popup !== null}
        aria-controls={popup ? "code-completions" : undefined}
        aria-activedescendant={popup ? `completion-${popup.index}` : undefined}
        className={cn(
          "min-w-0 flex-1 resize-none overflow-auto bg-transparent px-3 py-3 whitespace-pre text-text-primary outline-none",
          readOnly && "cursor-default text-text-secondary",
        )}
      />
    </div>

      {popup && (
        <div
          id="code-completions"
          role="listbox"
          aria-label="Подсказки"
          style={{ left: popup.left, top: popup.top, width: POPUP_W }}
          // mousedown, а не click: иначе поле потеряет фокус раньше выбора
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-20 overflow-hidden rounded-lg border border-border-strong bg-bg-card font-sans text-[13px] shadow-xl"
        >
          <ul className="max-h-44 overflow-y-auto py-1">
            {popup.items.map((item, i) => (
              <li
                key={item.kind + item.label}
                id={`completion-${i}`}
                role="option"
                aria-selected={i === popup.index}
                onMouseEnter={() => setPopup({ ...popup, index: i })}
                onClick={() => accept(item)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 px-2 py-1",
                  i === popup.index ? "bg-accent/15 text-text-primary" : "text-text-secondary",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded px-1 font-mono text-[10px] font-bold",
                    KIND_STYLE[item.kind].cls,
                  )}
                >
                  {KIND_STYLE[item.kind].mark}
                </span>
                <span className="font-mono text-text-primary">{item.label}</span>
                <span className="ml-auto truncate text-[11.5px] text-text-muted">{item.detail}</span>
              </li>
            ))}
          </ul>
          {active && (
            <p className="border-t border-border-subtle bg-bg-elevated px-3 py-2 text-[12.5px] leading-snug text-text-secondary">
              {active.doc}
            </p>
          )}
          <p className="border-t border-border-subtle px-3 py-1 text-[11px] text-text-faint">
            ↑↓ выбрать · Enter или Tab вставить · Esc закрыть
          </p>
        </div>
      )}
    </div>
  );
}
