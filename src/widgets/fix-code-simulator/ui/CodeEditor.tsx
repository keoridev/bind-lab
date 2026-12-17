import {
  useCallback,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
} from "react";
import { cn } from "@/shared/lib";
import { applyEditorKey, type EditorLanguage } from "../model/editorKeys";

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

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;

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
  };

  return (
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
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onScroll={syncScroll}
        className={cn(
          "min-w-0 flex-1 resize-none overflow-auto bg-transparent px-3 py-3 whitespace-pre text-text-primary outline-none",
          readOnly && "cursor-default text-text-secondary",
        )}
      />
    </div>
  );
}
