import { useCallback, useState } from "react";
import { detectLayoutFromChar, type KeyboardLayout } from "@/shared/lib";

export type TextOperationType =
  | "copy"
  | "cut"
  | "paste"
  | "undo"
  | "redo"
  | "select_all"
  | "type"
  | null;

interface HistoryState {
  past: string[];
  present: string;
  future: string[];
}

export function useTextOperations(initialText: string) {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: initialText,
    future: [],
  });
  const [selectionStart, setSelectionStart] = useState(0);
  const [selectionEnd, setSelectionEnd] = useState(0);
  const [selectionText, setSelectionText] = useState("");
  const [clipboardText, setClipboardText] = useState("");
  const [lastOperation, setLastOperation] = useState<TextOperationType>(null);
  const [layout, setLayout] = useState<KeyboardLayout>("RU");

  const pushText = useCallback(
    (nextText: string, operation: TextOperationType = "type") => {
      setHistory((prev) => {
        if (prev.present === nextText) return prev;
        return {
          past: [...prev.past.slice(-49), prev.present],
          present: nextText,
          future: [],
        };
      });
      setLastOperation(operation);
    },
    []
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      const nextPast = prev.past.slice(0, -1);
      return {
        past: nextPast,
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
    setLastOperation("undo");
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      const nextFuture = prev.future.slice(1);
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: nextFuture,
      };
    });
    setLastOperation("redo");
  }, []);

  const updateSelection = useCallback(
    (text: string, start: number, end: number) => {
      const safeStart = Math.max(0, start);
      const safeEnd = Math.max(safeStart, end);
      const selected = text.slice(safeStart, safeEnd);
      setSelectionStart(safeStart);
      setSelectionEnd(safeEnd);
      setSelectionText(selected);

      if (text.length > 0 && safeStart === 0 && safeEnd === text.length) {
        setLastOperation("select_all");
      }
    },
    []
  );

  const registerClipboard = useCallback(
    (op: "copy" | "cut" | "paste", text?: string) => {
      if (text !== undefined) {
        setClipboardText(text);
      }
      setLastOperation(op);
    },
    []
  );

  const updateLayoutFromKey = useCallback((key: string) => {
    if (key.length === 1) {
      setLayout((prev) => detectLayoutFromChar(key, prev));
    }
  }, []);

  const resetEditor = useCallback((nextText: string) => {
    setHistory({
      past: [],
      present: nextText,
      future: [],
    });
    setSelectionStart(0);
    setSelectionEnd(0);
    setSelectionText("");
    setLastOperation(null);
  }, []);

  return {
    text: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    selectionStart,
    selectionEnd,
    selectionText,
    clipboardText,
    lastOperation,
    layout,
    pushText,
    undo,
    redo,
    updateSelection,
    registerClipboard,
    updateLayoutFromKey,
    resetEditor,
  };
}

