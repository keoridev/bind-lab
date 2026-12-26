import type { ReactNode } from "react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronRight,
  FileText,
  Info,
  PenLine,
  Replace,
  Save,
  Search,
  Zap,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import { toast } from "sonner";
import { PresetToolbar } from "@/features/preset-loader";
import {
  countsAsPress,
  drillSolved,
  getTextDrill,
  parseDrillStart,
} from "../model/drills";
import {
  diagnoseNotepadIssue,
  diffEdit,
  diffKeep,
  diffExpectedText,
  isEditLevel,
  visibleSegment,
  getExpectedNotepadText,
  getNotepadChecklist,
} from "../model/feedback";
import {
  cn,
  detectLayoutFromChar,
  hasCyrillic,
  ruToLatin,
  type KeyboardLayout,
} from "@/shared/lib";

interface NotepadWorkspaceProps {
  level: TopicLevel;
  isSolved: boolean;
  onStartTimer: () => void;
  onSolved: () => void;
  onContextMenuBlocked: (e: React.MouseEvent) => void;
}

interface HistorySnapshot {
  value: string;
  start: number;
  end: number;
}

const NP5_ORIG = "Важный отчет: система работает стабильно и без сбоев.";
const NP5_CORRUPTED = "Важный отчет: [СБОЙ_ДАННЫХ_###]";

function generateCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `SYS-${digits}-KEY`;
}

const DETAILS_PREF_KEY = "bindlab-notepad-details";

function readDetailsPref(): boolean {
  try {
    return localStorage.getItem(DETAILS_PREF_KEY) === "open";
  } catch {
    return false;
  }
}

function writeDetailsPref(open: boolean): void {
  try {
    localStorage.setItem(DETAILS_PREF_KEY, open ? "open" : "closed");
  } catch {
    // хранилище недоступно — состояние живёт только в сессии
  }
}

/** Текст-«тень» для подсветки найденных мест: невидимый текст с цветными <mark>. */
function renderHighlighted(
  text: string,
  positions: number[],
  length: number,
  active: { start: number; end: number } | null
) {
  const out: ReactNode[] = [];
  let cursor = 0;
  positions.forEach((pos, i) => {
    if (pos < cursor) return;
    out.push(text.slice(cursor, pos));
    const isActive = active?.start === pos;
    out.push(
      <mark
        key={i}
        className={
          isActive
            ? "rounded-sm bg-orange-400 text-transparent shadow-[0_0_0_3px_rgb(251_146_60/0.45)]"
            : "rounded-sm bg-yellow-300/80 text-transparent"
        }
      >
        {text.slice(pos, pos + length)}
      </mark>
    );
    cursor = pos + length;
  });
  out.push(text.slice(cursor));
  // Последняя пустая строка нужна, чтобы высота «тени» совпала с полем
  out.push("\n");
  return out;
}

export function DualWorkspace({
  level,
  isSolved,
  onStartTimer,
  onSolved,
  onContextMenuBlocked,
}: NotepadWorkspaceProps) {
  const sourceRef = useRef<HTMLTextAreaElement | null>(null);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);

  const [sourceText, setSourceText] = useState("");
  const [editorText, setEditorText] = useState("");
  // Текст в редакторе в начале уровня — нужен, чтобы отличать «правку готового текста» от «набора с нуля»
  const [startText, setStartText] = useState("");
  const [sourceSelLen, setSourceSelLen] = useState(0);
  const [editorSelLen, setEditorSelLen] = useState(0);
  const [cursorPos, setCursorPos] = useState(0);

  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);
  const [clipboardText, setClipboardText] = useState("");
  const [layout, setLayout] = useState<KeyboardLayout | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(readDetailsPref);
  const toggleDetails = () =>
    setDetailsOpen((prev) => {
      writeDetailsPref(!prev);
      return !prev;
    });
  const [actionLogs, setActionLogs] = useState<string[]>([
    "Ожидание действий с клавиатуры",
  ]);

  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  // Текущее найденное место (для яркой подсветки и счётчика «2 из 5»)
  const [activeMatch, setActiveMatch] = useState<{ start: number; end: number } | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [replaceFrom, setReplaceFrom] = useState("");
  const [replaceTo, setReplaceTo] = useState("");
  const replaceFromRef = useRef<HTMLInputElement | null>(null);
  const replaceToRef = useRef<HTMLInputElement | null>(null);
  const masterToastLevelRef = useRef<string | null>(null);
  const [pressCount, setPressCount] = useState(0);
  const masterPresses = level.masterPresses;

  // Специальные флаги для уровней Блокнота
  const flagsRef = useRef({
    accessCode: "",
    np8SecretWord: "",
    np2SelectedAll: false,
    np4CutDone: false,
    np7CtrlBackspace: 0,
    np16SavedText: null as string | null,
  });
  const [savedText, setSavedText] = useState("");
  /** Нажали Ctrl + S, а номер ещё не дописан: объясняем, почему уровень не засчитан. */
  const [savedEarly, setSavedEarly] = useState(false);
  const [dynamicExpected, setDynamicExpected] = useState("");
  const editorTextRef = useRef("");

  const addLog = useCallback((entry: string) => {
    setActionLogs((prev) => {
      const cleaned =
        prev.length === 1 && prev[0] === "Ожидание действий с клавиатуры"
          ? []
          : prev;
      return [...cleaned.slice(-3), entry];
    });
  }, []);

  const selectionReqIdRef = useRef(0);
  const [selectionRequest, setSelectionRequest] = useState<{
    start: number;
    end: number;
    id: number;
  } | null>(null);

  const applyEditorSelection = useCallback(
    (text: string, start: number, end: number) => {
      setEditorText(text);
      setCursorPos(start);
      setEditorSelLen(Math.abs(end - start));
      selectionReqIdRef.current += 1;
      setSelectionRequest({ start, end, id: selectionReqIdRef.current });
    },
    []
  );

  // Устанавливаем фокус и позицию курсора строго при загрузке/сбросе уровня или Undo/Redo,
  // синхронно после коммита DOM (без таймера и без срабатывания при обычном вводе текста)
  useLayoutEffect(() => {
    if (!selectionRequest) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(selectionRequest.start, selectionRequest.end);
  }, [selectionRequest]);

  // Инициализация уровня Блокнота
  const setupLevel = useCallback(() => {
    setFindOpen(false);
    setFindQuery("");
    setReplaceOpen(false);
    setReplaceFrom("");
    setReplaceTo("");
    setPressCount(0);
    masterToastLevelRef.current = null;
    flagsRef.current.np2SelectedAll = false;
    flagsRef.current.np4CutDone = false;
    flagsRef.current.np7CtrlBackspace = 0;
    flagsRef.current.np16SavedText = null;

    let src = "";
    let ed = "";
    let selStart = 0;
    let selEnd = 0;
    let dynExp = "";
    let initialUndo: HistorySnapshot[] = [];
    let initialRedo: HistorySnapshot[] = [];

    switch (level.id) {
      case "np1":
        src = "Ожидаемый результат в Блокноте:\nПривет World";
        break;
      case "np2":
        src = "Нажми Ctrl + A внутри правого Блокнота.";
        ed =
          "Блокнот хранит текстовые заметки, списки и фрагменты кода.\nЧтобы скопировать весь файл целиком, не нужно тянуть мышку сверху вниз — достаточно нажать Ctrl + A.";
        break;
      case "np3": {
        const code = generateCode();
        flagsRef.current.accessCode = code;
        dynExp = code;
        src = code;
        break;
      }
      case "np4":
        src = "Правильный порядок:\nСтрока 1\nСтрока 2";
        ed = "Строка 2\nСтрока 1";
        break;
      case "np5":
        src = `Оригинал до сбоя:\n${NP5_ORIG}`;
        ed = NP5_CORRUPTED;
        selStart = NP5_CORRUPTED.length;
        selEnd = NP5_CORRUPTED.length;
        initialUndo = [
          { value: NP5_ORIG, start: 0, end: 0 },
          {
            value: NP5_CORRUPTED,
            start: NP5_CORRUPTED.length,
            end: NP5_CORRUPTED.length,
          },
        ];
        break;
      case "np6": {
        const v1 = "Версия файла: 1.0 (черновик)";
        const v2 = "Версия файла: 2.0 (готово)";
        src = `Ожидаемый результат:\n${v2}`;
        ed = v1;
        selStart = v1.length;
        selEnd = v1.length;
        initialRedo = [{ value: v2, start: v2.length, end: v2.length }];
        break;
      }
      case "np7":
        src = "Итоговая строка:\n>>> текст_заметки <<<";
        ed = "текст_заметки";
        selStart = 6;
        selEnd = 6;
        break;
      case "np8": {
        const phrase = "Я изучаю скучный старый метод";
        src = "Итоговая фраза:\nЯ изучаю быстрый метод";
        ed = phrase;
        const pos = phrase.indexOf("скучный");
        selStart = pos;
        selEnd = pos;
        break;
      }
      case "np9":
        src = "Оставь только:\nКод работает идеально";
        ed = "Код работает идеально баг ошибка сбой";
        selStart = ed.length;
        selEnd = ed.length;
        break;
      case "np10": {
        const secret = generateCode();
        flagsRef.current.np8SecretWord = secret;
        dynExp = secret;
        src =
          "Код начинается с SYS. Найди его поиском (Ctrl + F, SYS, Enter), выдели до конца строки (Shift + End), скопируй и оставь в Блокноте только код.";
        ed = `Журнал Блокнота #101: запуск модуля.\nЖурнал Блокнота #102: проверка памяти.\nЖурнал Блокнота #103: СЕКРЕТ: ${secret}\nЖурнал Блокнота #104: завершение.`;
        break;
      }
      case "np11":
        src = "Итоговая фраза:\nМой компьютер быстро работает всегда";
        ed = "Мой компьютер работает всегда";
        break;
      case "np12": {
        const s = "Код XXX готов";
        src = "Итоговая строка:\nКод готов";
        ed = s;
        const p = s.indexOf("XXX");
        selStart = p;
        selEnd = p;
        break;
      }
      case "np13":
        src = "Итоговая фраза:\nТест выполнен отлично";
        ed = "Тест выполнен плохо";
        selStart = ed.length;
        selEnd = ed.length;
        break;
      case "np14": {
        const s = "Система мусор сбой активна";
        src = "Итоговая фраза:\nСистема активна";
        ed = s;
        const p = s.indexOf("мусор");
        selStart = p;
        selEnd = p;
        break;
      }
      case "np16":
        src =
          "Допиши в конце номер упражнения 245 и сохрани файл: Ctrl + S.\nЗвёздочка * у имени файла значит «есть несохранённые изменения».";
        ed = "Домашнее задание по русскому языку\nУпражнение ";
        selStart = ed.length;
        selEnd = ed.length;
        break;
      case "np15":
        src = "Оставь только:\nГотово";
        ed = "Готово [удалить весь этот длинный хвост до конца строки]";
        selStart = 6;
        selEnd = 6;
        break;
      default: {
        const d = getTextDrill(level.id);
        if (d) {
          const parsed = parseDrillStart(d.start);
          src = d.source;
          ed = parsed.text;
          selStart = parsed.cursor;
          selEnd = parsed.cursor;
        }
        break;
      }
    }

    const finalStart =
      level.initialCursorPos ?? level.initialSelectionStart ?? selStart;
    const finalEnd =
      level.initialSelectionEnd ?? level.initialCursorPos ?? selEnd;

    setSourceText(src);
    setSourceSelLen(0);
    setSavedText(ed);
    setSavedEarly(false);
    setStartText(ed);
    setDynamicExpected(dynExp);
    setUndoStack(
      initialUndo.length > 0
        ? initialUndo
        : [{ value: ed, start: finalStart, end: finalEnd }]
    );
    setRedoStack(initialRedo);
    applyEditorSelection(ed, finalStart, finalEnd);
  }, [
    level.id,
    level.initialCursorPos,
    level.initialSelectionStart,
    level.initialSelectionEnd,
    applyEditorSelection,
  ]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setupLevel();
    }, 0);
    return () => window.clearTimeout(id);
  }, [setupLevel]);

  // Глобальный перехват Ctrl+F в Блокноте
  useEffect(() => {
    const handleFindShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyF") {
        e.preventDefault();
        onStartTimer();
        setFindOpen(true);
        requestAnimationFrame(() => {
          findInputRef.current?.focus();
          findInputRef.current?.select();
        });
      }
    };
    window.addEventListener("keydown", handleFindShortcut);
    return () => window.removeEventListener("keydown", handleFindShortcut);
  }, [onStartTimer]);

  const checkLevelCompletion = useCallback(
    (val: string, selStart: number, selEnd: number) => {
      if (isSolved) return;
      let passed = false;

      switch (level.id) {
        case "np1":
          passed = val.trim() === "Привет World";
          break;
        case "np2":
          passed =
            flagsRef.current.np2SelectedAll &&
            val.length > 0 &&
            selStart === 0 &&
            selEnd === val.length;
          break;
        case "np3":
          passed = val.trim() === flagsRef.current.accessCode;
          break;
        case "np4": {
          const lines = val
            .trim()
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean);
          passed =
            flagsRef.current.np4CutDone &&
            lines.length === 2 &&
            lines[0] === "Строка 1" &&
            lines[1] === "Строка 2";
          break;
        }
        case "np5":
          passed = val === NP5_ORIG;
          break;
        case "np6":
          passed = val === "Версия файла: 2.0 (готово)";
          break;
        case "np7":
          passed = val === ">>> текст_заметки <<<";
          break;
        case "np8":
          passed = val.trim() === "Я изучаю быстрый метод";
          break;
        case "np9":
          passed =
            flagsRef.current.np7CtrlBackspace >= 2 &&
            val.trim() === "Код работает идеально";
          break;
        case "np10":
          passed = val.trim() === flagsRef.current.np8SecretWord;
          break;
        case "np11":
          passed = val.trim() === "Мой компьютер быстро работает всегда";
          break;
        case "np12":
          passed = val.replace(/\s+/g, " ").trim() === "Код готов";
          break;
        case "np13":
          passed = val.trim() === "Тест выполнен отлично";
          break;
        case "np14":
          passed = val.replace(/\s+/g, " ").trim() === "Система активна";
          break;
        case "np15":
          passed = val.trim() === "Готово";
          break;
        case "np16":
          passed =
            flagsRef.current.np16SavedText === val && /\b245\b/.test(val);
          break;
        default: {
          const d = getTextDrill(level.id);
          if (d) passed = drillSolved(d, val);
          break;
        }
      }

      if (passed) {
        onSolved();
      }
    },
    [isSolved, level.id, onSolved]
  );

  // Ctrl + H: окно «Заменить» (в браузере это история — перехватываем)
  useEffect(() => {
    const handleReplaceShortcut = (e: KeyboardEvent) => {
      if (!((e.ctrlKey || e.metaKey) && !e.altKey && e.code === "KeyH")) return;
      // В браузере Ctrl + H — история; не даём ей открыться ни на одном уровне
      e.preventDefault();
      // Замена — приём уровня np26: на других уровнях она решала бы задачу в обход нужного сочетания
      if (isSolved || level.id !== "np26") return;
      onStartTimer();
      setFindOpen(false);
      setReplaceOpen(true);
      requestAnimationFrame(() => {
        replaceFromRef.current?.focus();
        replaceFromRef.current?.select();
      });
    };
    window.addEventListener("keydown", handleReplaceShortcut);
    return () => window.removeEventListener("keydown", handleReplaceShortcut);
  }, [isSolved, level.id, onStartTimer]);

  // Счётчик нажатий для уровней с целью «Мастер»
  useEffect(() => {
    if (!masterPresses || isSolved) return;
    const count = (e: KeyboardEvent) => {
      if (countsAsPress(e)) setPressCount((n) => n + 1);
    };
    window.addEventListener("keydown", count, true);
    return () => window.removeEventListener("keydown", count, true);
  }, [masterPresses, isSolved]);

  // Похвала за скорость: уровень пройден не дольше цели «Мастер»
  useEffect(() => {
    if (!isSolved || !masterPresses || masterToastLevelRef.current === level.id) return;
    masterToastLevelRef.current = level.id;
    if (pressCount <= masterPresses) {
      toast.success(`Мастер! Всего ${pressCount} нажат. (цель — ${masterPresses})`);
    } else {
      toast(`Готово за ${pressCount} нажат. Мастера можно пройти за ${masterPresses}.`);
    }
  }, [isSolved, masterPresses, pressCount, level.id]);

  const replaceAll = () => {
    const from = replaceFrom;
    if (!from) return;
    const parts = editorText.split(from);
    if (parts.length < 2) {
      addLog(`«${from}» не найдено`);
      return;
    }
    const next = parts.join(replaceTo);
    setUndoStack((prev) => [...prev.slice(-59), { value: next, start: 0, end: 0 }]);
    setRedoStack([]);
    applyEditorSelection(next, 0, 0);
    setReplaceOpen(false);
    addLog(`Заменено: ${parts.length - 1} шт. (Ctrl+H)`);
    checkLevelCompletion(next, 0, 0);
  };

  // Ctrl + S: «сохраняем» файл (и не даём браузеру открыть диалог сохранения страницы)
  useEffect(() => {
    editorTextRef.current = editorText;
  }, [editorText]);

  useEffect(() => {
    const handleSave = (e: KeyboardEvent) => {
      if (!((e.ctrlKey || e.metaKey) && !e.altKey && e.code === "KeyS")) return;
      e.preventDefault();
      if (e.repeat) return;
      onStartTimer();
      const text = editorTextRef.current;
      flagsRef.current.np16SavedText = text;
      setSavedText(text);
      setSavedEarly(level.id === "np16" && !/\b245\b/.test(text));
      addLog("Файл сохранён (Ctrl+S)");
      const el = editorRef.current;
      checkLevelCompletion(text, el?.selectionStart ?? 0, el?.selectionEnd ?? 0);
    };
    window.addEventListener("keydown", handleSave);
    return () => window.removeEventListener("keydown", handleSave);
  }, [addLog, checkLevelCompletion, level.id, onStartTimer]);

  const handleEditorChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (isSolved) return;
    onStartTimer();
    const nextVal = e.target.value;
    const start = e.target.selectionStart;
    const end = e.target.selectionEnd;

    const nativeEvent = e.nativeEvent as InputEvent;
    if (nativeEvent.data && /[а-яёА-ЯЁa-zA-Z]/.test(nativeEvent.data)) {
      setLayout((prev) =>
        detectLayoutFromChar(nativeEvent.data!.slice(-1), prev ?? "RU")
      );
    }

    setSavedEarly(false);
    setEditorText(nextVal);
    setCursorPos(start);
    setEditorSelLen(Math.abs(end - start));
    setUndoStack((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.value === nextVal) return prev;
      return [...prev.slice(-59), { value: nextVal, start, end }];
    });
    setRedoStack([]);
    checkLevelCompletion(nextVal, start, end);
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isSolved) return;
    onStartTimer();

    if (e.key.length === 1 && /[а-яёА-ЯЁa-zA-Z]/.test(e.key)) {
      setLayout((prev) => detectLayoutFromChar(e.key, prev ?? "RU"));
    }

    const isMod = e.ctrlKey || e.metaKey;

    if (isMod && !e.shiftKey && !e.altKey && e.code === "KeyZ") {
      e.preventDefault();
      if (undoStack.length > 1) {
        const cur = undoStack[undoStack.length - 1];
        const nextUndo = undoStack.slice(0, -1);
        const prevSnap = nextUndo[nextUndo.length - 1];
        setUndoStack(nextUndo);
        setRedoStack((r) => [...r, cur]);
        applyEditorSelection(prevSnap.value, prevSnap.start, prevSnap.end);
        addLog("Отмена (Ctrl+Z)");
        checkLevelCompletion(prevSnap.value, prevSnap.start, prevSnap.end);
      }
      return;
    }

    if (
      (isMod && !e.shiftKey && !e.altKey && e.code === "KeyY") ||
      (isMod && e.shiftKey && !e.altKey && e.code === "KeyZ")
    ) {
      e.preventDefault();
      if (redoStack.length > 0) {
        const nextSnap = redoStack[redoStack.length - 1];
        setRedoStack((r) => r.slice(0, -1));
        setUndoStack((u) => [...u, nextSnap]);
        applyEditorSelection(nextSnap.value, nextSnap.start, nextSnap.end);
        addLog("Возврат (Ctrl+Y)");
        checkLevelCompletion(nextSnap.value, nextSnap.start, nextSnap.end);
      }
      return;
    }

    if (isMod && e.code === "KeyA") {
      flagsRef.current.np2SelectedAll = true;
      addLog("Выделено всё (Ctrl+A)");
      requestAnimationFrame(() => {
        const el = editorRef.current;
        if (!el) return;
        setEditorSelLen(Math.abs(el.selectionEnd - el.selectionStart));
        setCursorPos(el.selectionStart);
        checkLevelCompletion(el.value, el.selectionStart, el.selectionEnd);
      });
    }

    if (isMod && e.code === "Backspace") {
      flagsRef.current.np7CtrlBackspace += 1;
      addLog("Удалено слово (Ctrl+Backspace)");
    }
  };

  const handleEditorSelectOrKeyUp = () => {
    const el = editorRef.current;
    if (!el) return;
    setEditorSelLen(Math.abs(el.selectionEnd - el.selectionStart));
    setCursorPos(el.selectionStart);
    checkLevelCompletion(el.value, el.selectionStart, el.selectionEnd);
  };

  const handleSourceSelect = () => {
    const el = sourceRef.current;
    if (!el) return;
    setSourceSelLen(Math.abs(el.selectionEnd - el.selectionStart));
  };

  // Ищем без учёта регистра; если ничего нет, а запрос набран русскими буквами — пробуем «как на английской»
  const findPositions = (query: string = findQuery): { positions: number[]; length: number; converted: boolean } => {
    const search = (q: string) => {
      const out: number[] = [];
      if (!q) return out;
      const hay = editorText.toLowerCase();
      const needle = q.toLowerCase();
      let i = hay.indexOf(needle);
      while (i !== -1) {
        out.push(i);
        i = hay.indexOf(needle, i + needle.length);
      }
      return out;
    };
    const q = query.trim();
    const direct = search(q);
    if (direct.length > 0 || !hasCyrillic(q)) return { positions: direct, length: q.length, converted: false };
    const latin = ruToLatin(q);
    return { positions: search(latin), length: latin.length, converted: true };
  };
  const findResult = findPositions(findQuery);
  const findMatchesCount = findResult.positions.length;

  const goToNextMatch = () => {
    const { positions, length } = findResult;
    if (positions.length === 0) return;
    // Идём дальше от текущего совпадения; фокус остаётся в строке поиска, как в настоящем Блокноте,
    // поэтому повторный Enter снова ищет следующее, а не вставляет перенос строки в текст.
    const from = activeMatch ? activeMatch.end : (editorRef.current?.selectionEnd ?? 0);
    const next = positions.find((p) => p >= from) ?? positions[0];
    setActiveMatch({ start: next, end: next + length });
    scrollEditorToOffset(next);
    addLog(`Найдено: «${editorText.slice(next, next + length)}» (Enter)`);
  };

  /** Прокручивает поле так, чтобы найденное место было на виду (setSelectionRange сам этого не делает). */
  const scrollEditorToOffset = (offset: number) => {
    const el = editorRef.current;
    if (!el) return;
    const line = editorText.slice(0, offset).split("\n").length - 1;
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 24;
    const top = line * lh;
    if (top < el.scrollTop || top > el.scrollTop + el.clientHeight - lh * 2) {
      el.scrollTop = Math.max(0, top - el.clientHeight / 3);
    }
  };

  const closeFind = () => {
    const match = activeMatch;
    setActiveMatch(null);
    setFindOpen(false);
    // Найденное место остаётся выделенным в тексте — с ним можно работать клавишами (Shift + End и т.д.)
    if (match) {
      applyEditorSelection(editorText, match.start, match.end);
      return;
    }
    requestAnimationFrame(() => editorRef.current?.focus());
  };

  const lineCount = editorText === "" ? 1 : editorText.split(/\r?\n/).length;

  const expectedText = useMemo(
    () =>
      getExpectedNotepadText(level.id, {
        accessCode: level.id === "np3" ? dynamicExpected || sourceText : undefined,
        secretWord: level.id === "np10" ? dynamicExpected : undefined,
        np5Orig: NP5_ORIG,
      }),
    [level.id, dynamicExpected, sourceText]
  );

  const sampleDiff = useMemo(
    () => (expectedText ? diffExpectedText(expectedText, editorText) : null),
    [expectedText, editorText]
  );

  const feedback = useMemo(
    () =>
      savedEarly
        ? {
            kind: "warning" as const,
            message: "Файл сохранён, но номера 245 в нём ещё нет. Допиши его и снова нажми Ctrl + S.",
          }
        : diagnoseNotepadIssue(
        level.id,
        expectedText,
        editorText,
        layout,
        isSolved,
        startText
      ),
    [savedEarly, level.id, expectedText, editorText, layout, isSolved, startText]
  );

  const editLevel = isEditLevel(startText, expectedText);
  const editDiff = useMemo(
    () => (editLevel && expectedText ? diffEdit(startText, expectedText) : null),
    [editLevel, startText, expectedText]
  );
  const keepDiff = useMemo(
    () => (editLevel && expectedText ? diffKeep(startText, expectedText) : null),
    [editLevel, startText, expectedText]
  );
  const matchesExpected =
    !!expectedText &&
    editorText.replace(/\r\n/g, "\n") === expectedText.replace(/\r\n/g, "\n");

  const checklist = useMemo(
    () =>
      getNotepadChecklist(
        level.id,
        level.steps,
        editorText,
        layout,
        isSolved,
        sampleDiff,
        startText,
        expectedText
      ),
    [level.id, level.steps, editorText, layout, isSolved, sampleDiff, startText, expectedText]
  );

  // Для np3 (копирование из источника) оставляем выделяемый textarea, для остальных — живая сверка с образцом
  const showCopyableSource = level.id === "np3" || !expectedText;

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.25fr]">
      {/* Левая панель: Образец + живая сверка + чек-лист шагов */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-bg-card shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-bg-elevated px-4 py-2.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
            <FileText className="h-4 w-4 text-accent-soft" />
            <span>
              {showCopyableSource ? "Документ-источник" : "Образец и шаги"}
            </span>
            {sampleDiff && (
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                  isSolved || sampleDiff.percent === 100 || (editLevel && matchesExpected)
                    ? "bg-success/15 text-success"
                    : !editLevel && sampleDiff.hasMismatch
                      ? "bg-error/15 text-error"
                      : "bg-surface-hover text-text-secondary"
                )}
              >
                {editLevel
                  ? isSolved || matchesExpected
                    ? "совпало"
                    : "правим"
                  : isSolved
                    ? "100%"
                    : `${sampleDiff.percent}%`}
              </span>
            )}
          </div>
          {level.id === "np3" && <PresetToolbar
            onLoadRandom={() => {
              const nextCode = generateCode();
              flagsRef.current.accessCode = nextCode;
              setDynamicExpected(nextCode);
              setSourceText(nextCode);
              addLog("Случайный код загружен");
            }}
            onLoadBuggy={() => {
              setSourceText(
                "Привет   мир!!   тут   лишние   пробелы   и   баг"
              );
              addLog("Заготовка с ошибками загружена");
            }}
          />}
        </div>

        {/* Живая сверка с образцом (подсветка совпадений, текущего символа и расхождений) */}
        {/* Правка готового текста: наглядно «Было → Должно стать» */}
        {sampleDiff && editDiff && (
          <div className="flex flex-col gap-3 border-b border-border-subtle bg-bg-primary/60 p-4">
            {(
              [
                { key: "before", title: "Было сейчас в Блокноте", mid: editDiff.removed, tone: "text-error bg-error/15 line-through decoration-error" },
                { key: "after", title: "Должно стать", mid: editDiff.added, tone: "text-success bg-success/15 font-bold" },
              ] as const
            ).map((b) => (
              <div key={b.key}>
                <div className="mb-1 text-[11px] font-semibold text-text-muted">
                  {b.title}
                </div>
                <div className="whitespace-pre-wrap break-words rounded-lg border border-border-subtle bg-bg-card px-3 py-2.5 font-mono text-[15px] leading-relaxed text-text-secondary">
                  {keepDiff ? (
                    b.key === "before" ? (
                      <>
                        <span className="rounded-xs bg-error/15 px-0.5 text-error line-through decoration-error">
                          {keepDiff.before}
                        </span>
                        <span className="rounded-xs bg-success/15 px-0.5 font-bold text-success">
                          {keepDiff.kept}
                        </span>
                        <span className="rounded-xs bg-error/15 px-0.5 text-error line-through decoration-error">
                          {keepDiff.after}
                        </span>
                      </>
                    ) : (
                      <span className="rounded-xs bg-success/15 px-0.5 font-bold text-success">
                        {keepDiff.kept}
                      </span>
                    )
                  ) : (
                    <>
                      {editDiff.prefix}
                      {b.mid && (
                        <span className={cn("rounded-xs px-0.5", b.tone)}>
                          {visibleSegment(b.mid)}
                        </span>
                      )}
                      {editDiff.suffix}
                    </>
                  )}
                </div>
              </div>
            ))}
            <p className="text-[11.5px] leading-snug text-text-muted">
              <span className="font-semibold text-error">Красным</span> — что убрать,{" "}
              <span className="font-semibold text-success">зелёным</span> — что должно остаться или появиться.
              Правь текст в Блокноте справа.
            </p>
          </div>
        )}

        {sampleDiff && !editDiff && (
          <div className="border-b border-border-subtle bg-bg-primary/60 p-4">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-text-muted">
              <span>Ожидаемый результат</span>
              {sampleDiff.hasMismatch && (
                <span className="normal-case font-medium text-error">
                  Есть расхождение
                </span>
              )}
            </div>
            <div className="whitespace-pre-wrap break-words rounded-lg border border-border-subtle bg-bg-card px-3 py-2.5 font-mono text-[15px] leading-relaxed">
              {sampleDiff.matched && (
                <span className="rounded-xs bg-success/15 text-success">
                  {sampleDiff.matched}
                </span>
              )}
              {sampleDiff.hasMismatch && sampleDiff.mismatchExpected && (
                <span
                  title={`Введено: ${sampleDiff.mismatchActual}`}
                  className="rounded-xs bg-error/20 font-bold text-error underline decoration-error decoration-wavy"
                >
                  {sampleDiff.mismatchExpected === " "
                    ? "␣"
                    : sampleDiff.mismatchExpected}
                </span>
              )}
              {!sampleDiff.hasMismatch && sampleDiff.currentChar && (
                <span className="rounded-xs bg-accent px-0.5 font-bold text-white">
                  {sampleDiff.currentChar === " "
                    ? "␣"
                    : sampleDiff.currentChar === "\n"
                      ? "↵\n"
                      : sampleDiff.currentChar}
                </span>
              )}
              {sampleDiff.remaining && (
                <span className="text-text-muted">{sampleDiff.remaining}</span>
              )}
            </div>
          </div>
        )}

        {/* Выделяемый источник (нужен для копирования на np3 и справочных уровней) */}
        {showCopyableSource && (
          <textarea
            ref={sourceRef}
            readOnly
            spellCheck={false}
            value={sourceText}
            onSelect={handleSourceSelect}
            onKeyUp={handleSourceSelect}
            onMouseUp={handleSourceSelect}
            onCopy={() => {
              onStartTimer();
              const el = sourceRef.current;
              if (!el) return;
              const sel = el.value.slice(el.selectionStart, el.selectionEnd);
              if (sel) {
                setClipboardText(sel);
                addLog("Скопировано из источника");
              }
            }}
            onContextMenu={onContextMenuBlocked}
            aria-label="Документ-источник"
            className="min-h-[110px] flex-1 resize-y bg-bg-elevated p-4 font-mono text-[13.5px] leading-[1.65] text-text-primary outline-none focus:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--bl-accent)_45%,transparent)]"
          />
        )}

        {/* Чек-лист шагов текущего уровня */}
        <div className="flex flex-1 flex-col gap-2 bg-bg-card p-4">
          <span className="text-xs font-semibold text-text-muted">
            Шаги уровня
          </span>
          <ol className="flex flex-col gap-1.5">
            {checklist.map((item, idx) => (
              <li
                key={`${item.label}-${idx}`}
                className={cn(
                  "flex items-start gap-2.5 rounded-lg border px-3 py-2 text-[14.5px] leading-snug transition-colors",
                  item.done &&
                    "border-transparent py-1.5 text-text-muted",
                  item.active &&
                    "border-accent/60 bg-accent/10 py-2.5 text-[16px] font-semibold text-text-primary shadow-[0_0_0_1px_color-mix(in_oklab,var(--bl-accent)_25%,transparent)]",
                  !item.done &&
                    !item.active &&
                    "border-transparent text-text-secondary"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold",
                    item.done
                      ? "bg-success text-on-success"
                      : item.active
                        ? "bg-accent text-white"
                        : "bg-surface-hover text-text-muted"
                  )}
                >
                  {item.done ? <Check className="h-2.5 w-2.5 stroke-[3]" /> : idx + 1}
                </span>
                <span className="min-w-0">
                  <span className={cn(item.done && "line-through opacity-60")}>
                    {item.label}
                  </span>
                  {item.note && !item.done && (
                    <span
                      className={cn(
                        "mt-1 block text-[13.5px] font-normal leading-relaxed",
                        item.active ? "text-text-secondary" : "text-text-muted"
                      )}
                    >
                      {item.note}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div
          data-kids-hide
          className="flex items-center justify-between border-t border-border-subtle bg-bg-elevated px-3.5 py-2 text-[11.5px] text-text-secondary"
        >
          <span>
            {showCopyableSource
              ? "Только для выделения и копирования"
              : "Сверка обновляется при каждом символе"}
          </span>
          <span className="font-mono">
            Симв: {expectedText ? expectedText.length : sourceText.length}
            {showCopyableSource ? ` | Выделено: ${sourceSelLen}` : ""}
          </span>
        </div>
      </div>

      {/* Правая панель: Рабочий Блокнот */}
      <div
        className={cn(
          "flex flex-col overflow-hidden rounded-xl border bg-bg-card shadow-card transition-all",
          isSolved
            ? "border-success shadow-[0_0_0_1px_color-mix(in_oklab,var(--bl-success)_35%,transparent),0_16px_38px_-16px_color-mix(in_oklab,var(--bl-success)_25%,transparent)]"
            : "border-border-subtle"
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle bg-bg-elevated px-4 py-2.5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
            <PenLine className="h-4 w-4 text-success" />
            <span>Рабочий Блокнот</span>
            {masterPresses !== undefined && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11.5px] font-medium",
                  pressCount <= masterPresses
                    ? "bg-success/15 text-success"
                    : "bg-warning/15 text-warning"
                )}
                title="Сколько клавиш нажато. Уложись в цель — получи значок «Мастер»."
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                {isSolved && pressCount <= masterPresses
                  ? `Мастер! ${pressCount} нажат.`
                  : `Нажатий: ${pressCount} · Мастер ≤ ${masterPresses}`}
              </span>
            )}
            {level.id === "np16" && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11.5px] font-medium",
                  editorText === savedText
                    ? "bg-success/15 text-success"
                    : "bg-warning/15 text-warning"
                )}
              >
                <Save className="h-3.5 w-3.5" />
                {editorText === savedText ? "домашка.txt — сохранено" : "*домашка.txt — не сохранено"}
              </span>
            )}
          </div>
          <span data-kids-hide className="font-mono text-[11.5px] text-text-secondary">
            Стр: {lineCount} | Симв: {editorText.length} | Выделено:{" "}
            {editorSelLen}
          </span>
        </div>

        {findOpen && (
          <div className="flex items-center gap-2 border-b border-border-subtle bg-bg-elevated px-3.5 py-2">
            <Search className="h-4 w-4 text-text-secondary" />
            <input
              ref={findInputRef}
              type="text"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                setActiveMatch(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  goToNextMatch();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  closeFind();
                }
              }}
              placeholder="Что найти? Enter — перейти, Esc — закрыть"
              className="h-9 flex-1 rounded-md border border-border-strong bg-bg-primary px-3 font-mono text-[14px] text-text-primary outline-none focus:border-accent"
            />
            <span className="font-mono text-[13px] font-semibold text-text-primary">
              {findMatchesCount === 0
                ? findQuery.trim()
                  ? "не найдено"
                  : "введи слово"
                : (() => {
                    const idx = activeMatch
                      ? findResult.positions.indexOf(activeMatch.start) + 1
                      : 0;
                    return idx > 0
                      ? `${idx} из ${findMatchesCount}`
                      : `${findMatchesCount} совп.`;
                  })()}
            </span>
          </div>
        )}
        {replaceOpen && (
          <div className="flex flex-wrap items-center gap-2 border-b border-border-subtle bg-bg-elevated px-3.5 py-2">
            <Replace className="h-4 w-4 text-text-secondary" aria-hidden="true" />
            <input
              ref={replaceFromRef}
              type="text"
              aria-label="Найти"
              value={replaceFrom}
              onChange={(e) => setReplaceFrom(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setReplaceOpen(false);
                  editorRef.current?.focus();
                } else if (e.key === "Enter") {
                  // Сначала заполняем «Заменить на», иначе Enter стёр бы все найденные слова
                  e.preventDefault();
                  replaceToRef.current?.focus();
                }
              }}
              placeholder="Найти"
              className="h-8 w-36 rounded-md border border-border-strong bg-bg-primary px-2.5 font-mono text-xs text-text-primary outline-none focus:border-accent"
            />
            <input
              type="text"
              ref={replaceToRef}
              aria-label="Заменить на"
              value={replaceTo}
              onChange={(e) => setReplaceTo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setReplaceOpen(false);
                  editorRef.current?.focus();
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  replaceAll();
                }
              }}
              placeholder="Заменить на"
              className="h-8 w-36 rounded-md border border-border-strong bg-bg-primary px-2.5 font-mono text-xs text-text-primary outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={replaceAll}
              className="h-8 rounded-md bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              Заменить все (Enter)
            </button>
          </div>
        )}
        {findOpen && findResult.converted && findMatchesCount > 0 && (
          <p className="border-b border-border-subtle bg-warning/10 px-3.5 py-1.5 text-xs text-warning">
            Включена русская раскладка — ищу «{ruToLatin(findQuery.trim())}». Переключить: Alt + Shift.
          </p>
        )}

        <div className="relative min-h-[240px] flex-1 bg-bg-primary focus-within:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--bl-accent)_45%,transparent)]">
          {/* Подсветка поиска лежит под полем: все совпадения — жёлтым, текущее — оранжевым */}
          {findOpen && findResult.positions.length > 0 && (
            <div
              ref={highlightRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-y-scroll whitespace-pre-wrap break-words p-4 font-mono text-[15px] leading-[1.65] text-transparent"
            >
              {renderHighlighted(editorText, findResult.positions, findResult.length, activeMatch)}
            </div>
          )}
        <textarea
          ref={editorRef}
          spellCheck={false}
          autoComplete="off"
          value={editorText}
          onChange={handleEditorChange}
          onKeyDown={handleEditorKeyDown}
          onKeyUp={handleEditorSelectOrKeyUp}
          onSelect={handleEditorSelectOrKeyUp}
          onMouseUp={handleEditorSelectOrKeyUp}

          onCopy={() => {
            onStartTimer();
            const el = editorRef.current;
            if (!el) return;
            const sel = el.value.slice(el.selectionStart, el.selectionEnd);
            if (sel) {
              setClipboardText(sel);
              addLog("Скопировано (Ctrl+C)");
            }
          }}
          onCut={() => {
            onStartTimer();
            const el = editorRef.current;
            if (!el) return;
            const sel = el.value.slice(el.selectionStart, el.selectionEnd);
            if (sel) {
              setClipboardText(sel);
              addLog("Вырезано (Ctrl+X)");
            } else {
              addLog("Ничего не выделено — Ctrl + X вырезает только выделенный текст");
            }
            flagsRef.current.np4CutDone = true;
          }}
          onPaste={(e) => {
            onStartTimer();
            const pasted = e.clipboardData?.getData("text") || clipboardText;
            if (pasted) setClipboardText(pasted);
            addLog("Вставлено (Ctrl+V)");
          }}
          onContextMenu={onContextMenuBlocked}
          placeholder="Кликни сюда и работай с клавиатуры..."
          aria-label="Рабочий Блокнот"
          onScroll={(e) => {
            if (highlightRef.current) highlightRef.current.scrollTop = e.currentTarget.scrollTop;
          }}
          className="editor-field absolute inset-0 h-full w-full resize-none overflow-y-scroll bg-transparent p-4 font-mono text-[15px] leading-[1.65] text-text-primary placeholder-text-muted outline-none"
        />
        </div>

        {/* Живая диагностика расхождения / подсказка прямо под полем ввода */}
        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "flex items-start gap-2 border-t px-3.5 py-2.5 text-[14px] leading-snug",
              feedback.kind === "success" &&
                "border-success/30 bg-success/10 text-success",
              feedback.kind === "warning" &&
                "border-warning/35 bg-warning/10 text-warning",
              feedback.kind === "error" &&
                "border-error/35 bg-error/10 text-error",
              feedback.kind === "hint" &&
                "border-border-subtle bg-bg-elevated text-text-secondary"
            )}
          >
            {feedback.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : feedback.kind === "hint" ? (
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        {/* Короткая подсказка + свёрнутые тех-детали */}
        <div className="flex flex-col gap-2 border-t border-border-subtle bg-bg-card px-3.5 py-2.5">
          {level.id === "np1" && (
            <div
              role="note"
              className="flex items-start gap-2 rounded-lg border border-border-subtle bg-bg-elevated px-2.5 py-2 text-[12px] leading-snug text-text-secondary"
            >
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" />
              <span>
                <strong className="font-medium text-text-primary">
                  Сейчас ждём: {layout === "RU" ? "EN" : "RU"}-раскладку.
                </strong>{" "}
                <span data-adult-only>
                Браузер не видит{" "}
                <kbd className="font-mono font-semibold text-text-primary">
                  Win + Пробел
                </kbd>
                : его забирает Windows. Нажми{" "}
                <kbd className="font-mono font-semibold text-text-primary">
                  Alt + Shift
                </kbd>{" "}
                или переключи язык на панели задач — тренажёр увидит смену
                по следующей набранной букве.
                </span>
                <span className="kids-only">
                  Смени язык: <kbd className="font-mono font-semibold text-text-primary">Alt + Shift</kbd> (Win + Пробел занят Windows).
                </span>
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleDetails}
              aria-expanded={detailsOpen}
              aria-controls="notepad-details"
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] font-medium text-text-muted transition-colors hover:bg-surface-hover hover:text-text-primary"
            >
              <ChevronRight
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  detailsOpen && "rotate-90"
                )}
              />
              Детали
            </button>
            {!detailsOpen && (
              <span className="font-mono text-[11px] text-text-faint">
                {layout ?? "—"} · курсор {cursorPos}
              </span>
            )}
          </div>

          {detailsOpen && (
            <div id="notepad-details" className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    title="Определяется автоматически по последней введённой букве."
                    className={cn(
                      "rounded-md border px-2 py-0.5 font-mono text-[11.5px] font-semibold",
                      layout === "RU" &&
                        "border-accent/50 bg-accent/15 text-accent-soft",
                      layout === "EN" &&
                        "border-success/50 bg-success/15 text-success",
                      !layout &&
                        "border-border-subtle bg-bg-primary text-text-secondary"
                    )}
                  >
                    Раскладка: {layout ?? "—"}
                  </span>

                  <span className="max-w-[280px] truncate rounded-md border border-border-subtle bg-bg-primary px-2 py-0.5 font-mono text-[11.5px] text-text-secondary">
                    Буфер:{" "}
                    <strong className="font-medium text-text-primary">
                      {clipboardText
                        ? `"${clipboardText.replace(/\s+/g, " ").slice(0, 24)}"`
                        : "пусто"}
                    </strong>
                  </span>
                </div>

                <span className="font-mono text-[11.5px] text-text-secondary">
                  Курсор: {cursorPos}
                </span>
              </div>

              <div className="flex w-full items-center gap-1.5 overflow-hidden font-mono text-[11px] text-text-muted">
                {actionLogs.map((entry, idx) => (
                  <span
                    key={`${entry}-${idx}`}
                    className="flex min-w-0 items-center gap-1.5"
                  >
                    {idx > 0 && <span className="shrink-0">-&gt;</span>}
                    <span
                      className={cn(
                        "truncate rounded border px-2 py-0.5",
                        idx === actionLogs.length - 1
                          ? "border-accent/45 bg-bg-primary text-text-primary"
                          : "border-border-subtle bg-bg-primary text-text-secondary"
                      )}
                    >
                      {entry}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
