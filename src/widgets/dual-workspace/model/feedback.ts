import type { KeyboardLayout } from "@/shared/lib";
import { getTextDrill, TEXT_DRILLS } from "./drills";

export interface ExpectedDiff {
  matched: string;
  mismatchExpected: string;
  mismatchActual: string;
  currentChar: string;
  remaining: string;
  percent: number;
  hasMismatch: boolean;
}

export interface NotepadFeedback {
  kind: "success" | "hint" | "warning" | "error";
  message: string;
}

export interface ChecklistItem {
  label: string;
  /** Пояснение под шагом: что происходит и какие есть другие способы. */
  note?: string;
  done: boolean;
  active: boolean;
}

const CYRILLIC_RE = /[а-яА-ЯёЁ]/;
const LATIN_RE = /[a-zA-Z]/;

/** Ожидаемый итоговый текст в Блокноте для уровней сверки по образцу. */
export function getExpectedNotepadText(
  levelId: string,
  extra: { accessCode?: string; secretWord?: string; np5Orig?: string }
): string | null {
  switch (levelId) {
    case "np1":
      return "Привет World";
    case "np3":
      return extra.accessCode || null;
    case "np4":
      return "Строка 1\nСтрока 2";
    case "np5":
      return extra.np5Orig ?? null;
    case "np6":
      return "Версия файла: 2.0 (готово)";
    case "np7":
      return ">>> текст_заметки <<<";
    case "np8":
      return "Я изучаю быстрый метод";
    case "np9":
      return "Код работает идеально";
    case "np10":
      return extra.secretWord || null;
    case "np11":
      return "Мой компьютер быстро работает всегда";
    case "np12":
      return "Код готов";
    case "np13":
      return "Тест выполнен отлично";
    case "np14":
      return "Система активна";
    case "np15":
      return "Готово";
    case "np16":
      return "Домашнее задание по русскому языку\nУпражнение 245";
    default:
      return getTextDrill(levelId)?.expected ?? null;
  }
}

/** Сравнивает текущий текст редактора с образцом посимвольно. */
export function diffExpectedText(
  expected: string,
  actual: string
): ExpectedDiff {
  const normExp = expected.replace(/\r\n/g, "\n");
  const normAct = actual.replace(/\r\n/g, "\n");

  let matchLen = 0;
  const minLen = Math.min(normExp.length, normAct.length);
  while (matchLen < minLen && normExp[matchLen] === normAct[matchLen]) {
    matchLen += 1;
  }

  const hasMismatch =
    normAct.length > matchLen &&
    (matchLen < normExp.length || normAct.length > normExp.length);

  const matched = normExp.slice(0, matchLen);
  const mismatchExpected = hasMismatch ? (normExp[matchLen] ?? "") : "";
  const mismatchActual = hasMismatch ? (normAct[matchLen] ?? "") : "";
  const currentChar =
    !hasMismatch && matchLen < normExp.length ? normExp[matchLen] : "";
  const remainingStart = hasMismatch
    ? Math.min(normExp.length, matchLen + 1)
    : !hasMismatch && matchLen < normExp.length
      ? matchLen + 1
      : normExp.length;
  const remaining = normExp.slice(remainingStart);

  const percent =
    normExp.length > 0
      ? Math.min(100, Math.round((matchLen / normExp.length) * 100))
      : 0;

  return {
    matched,
    mismatchExpected,
    mismatchActual,
    currentChar,
    remaining,
    percent,
    hasMismatch,
  };
}

/** Что нужно изменить в уже готовом тексте: общий хвост и начало отбрасываем, остаётся «убрать → добавить». */
export interface EditDiff {
  prefix: string;
  removed: string;
  added: string;
  suffix: string;
}

export function diffEdit(from: string, to: string): EditDiff {
  const a = from.replace(/\r\n/g, "\n");
  const b = to.replace(/\r\n/g, "\n");
  const max = Math.min(a.length, b.length);
  let p = 0;
  while (p < max && a[p] === b[p]) p += 1;
  let s = 0;
  while (s < max - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s += 1;
  return {
    prefix: a.slice(0, p),
    removed: a.slice(p, a.length - s),
    added: b.slice(p, b.length - s),
    suffix: a.slice(a.length - s),
  };
}

/** Уровни «оставь только …»: образец целиком лежит внутри стартового текста. */
export function diffKeep(from: string, to: string): { before: string; kept: string; after: string } | null {
  const a = from.replace(/\r\n/g, "\n");
  const b = to.replace(/\r\n/g, "\n");
  if (!b.trim()) return null;
  const i = a.indexOf(b);
  if (i === -1 || b.length === a.length) return null;
  return { before: a.slice(0, i), kept: b, after: a.slice(i + b.length) };
}

/** Делает пробелы и переносы в подсвеченном фрагменте видимыми. */
export function visibleSegment(seg: string): string {
  return seg
    .replace(/^ +| +$/g, (m) => "␣".repeat(m.length))
    .replace(/\n/g, "↵\n");
}

/** Уровень «правка готового текста»: в редакторе уже что-то есть, и итог отличается от старта. */
export function isEditLevel(startText: string | null | undefined, expected: string | null): boolean {
  return !!expected && !!startText && startText.replace(/\r\n/g, "\n") !== expected.replace(/\r\n/g, "\n");
}

function formatVisibleChar(ch: string): string {
  if (ch === " ") return "Пробел";
  if (ch === "\n") return "Enter (новая строка)";
  return `«${ch}»`;
}

/**
 * Понятная диагностика причины расхождения с образцом — никакого «молча не работает».
 */
export function diagnoseNotepadIssue(
  levelId: string,
  expected: string | null,
  actual: string,
  layout: KeyboardLayout | null,
  isSolved: boolean,
  startText?: string | null
): NotepadFeedback | null {
  if (isSolved) {
    return { kind: "success", message: "Точное совпадение с образцом!" };
  }
  if (!expected) return null;

  const normExp = expected.replace(/\r\n/g, "\n");
  const normAct = actual.replace(/\r\n/g, "\n");

  // Правка готового текста: сравниваем «что убрать → что добавить», а не посимвольно с начала
  if (isEditLevel(startText, expected)) {
    if (normAct === (startText ?? "").replace(/\r\n/g, "\n")) {
      return {
        kind: "hint",
        message: "Текст пока не менялся. Сравни «Было» и «Должно стать» слева и выполни шаги по порядку.",
      };
    }
    if (levelId === "np16" && /\b245\b/.test(normAct)) {
      return { kind: "hint", message: "Номер на месте. Теперь сохрани файл: зажми Ctrl и нажми S." };
    }
    // Текст верный, а уровень не засчитан: нужное сочетание так и не нажали
    if (normAct.trim() === normExp.trim() && (levelId === "np4" || levelId === "np9")) {
      return {
        kind: "warning",
        message: `Текст верный, но здесь учимся ${levelId === "np4" ? "вырезать: Ctrl + X" : "стирать слова: Ctrl + Backspace"}. Нажми «Сбросить» и попробуй ещё раз.`,
      };
    }
    if (normAct.trim() === normExp.trim() && normAct !== normExp) {
      return {
        kind: "warning",
        message: "Почти готово: лишний пробел или перенос строки в начале или в конце текста.",
      };
    }
    const d = diffEdit(normAct, normExp);
    const show = (t: string) => `«${visibleSegment(t)}»`;
    if (d.removed && !d.added) {
      return { kind: "warning", message: `Лишний фрагмент ${show(d.removed)} — удали его.` };
    }
    if (!d.removed && d.added) {
      return { kind: "warning", message: `Не хватает фрагмента ${show(d.added)} — допиши его.` };
    }
    if (d.removed && d.added.startsWith(d.removed)) {
      return {
        kind: "hint",
        message: `Пока всё верно. Осталось дописать ${show(d.added.slice(d.removed.length))}.`,
      };
    }
    return {
      kind: "warning",
      message: `Сейчас ${show(d.removed)}, а по образцу должно быть ${show(d.added)}.`,
    };
  }

  if (normAct.length === 0) {
    if (levelId === "np1") {
      return {
        kind: "hint",
        message: "Начни с ввода слова «Привет» на русской раскладке (RU).",
      };
    }
    return null;
  }

  // Лишние пробелы в начале или конце
  if (normAct.trim() === normExp.trim() && normAct !== normExp) {
    return {
      kind: "warning",
      message: "Есть лишний пробел в начале или конце строки — убери его клавишей Backspace.",
    };
  }

  // Двойной пробел при совпадении слов
  if (normAct.replace(/\s+/g, " ").trim() === normExp.replace(/\s+/g, " ").trim() && normAct !== normExp) {
    return {
      kind: "warning",
      message: "Проверь пробелы или переносы строк — где-то лишний пробел или не хватает Enter.",
    };
  }

  const diff = diffExpectedText(normExp, normAct);

  if (diff.hasMismatch) {
    const expCh = diff.mismatchExpected;
    const actCh = diff.mismatchActual;

    // 1. Лишний хвост после полного совпадения
    if (!expCh && actCh) {
      return {
        kind: "error",
        message: `В конце есть лишний символ ${formatVisibleChar(actCh)} — удали его клавишей Backspace.`,
      };
    }

    // 2. Ошибка регистра (строчная вместо заглавной или наоборот)
    if (expCh.toLowerCase() === actCh.toLowerCase() && expCh !== actCh) {
      if (expCh === expCh.toUpperCase() && actCh === actCh.toLowerCase()) {
        return {
          kind: "warning",
          message: `В образце нужна заглавная буква «${expCh}» — используй Shift (или проверь Caps Lock).`,
        };
      }
      return {
        kind: "warning",
        message: `В образце нужна строчная буква «${expCh}» — проверь, не включён ли Caps Lock.`,
      };
    }

    // 3. Неверная раскладка RU / EN
    if (LATIN_RE.test(expCh) && CYRILLIC_RE.test(actCh)) {
      return {
        kind: "warning",
        message:
          "В образце английская буква, а сейчас раскладка RU — переключи на EN (Alt + Shift или Win + Пробел).",
      };
    }
    if (CYRILLIC_RE.test(expCh) && LATIN_RE.test(actCh)) {
      return {
        kind: "warning",
        message:
          "В образце русская буква, а сейчас раскладка EN — переключи на RU (Alt + Shift или Win + Пробел).",
      };
    }

    // 4. Не хватает пробела или лишний пробел
    if (expCh === " " && actCh !== " ") {
      return {
        kind: "warning",
        message: "Здесь нужен пробел между словами — нажми Пробел.",
      };
    }
    if (expCh !== " " && actCh === " ") {
      return {
        kind: "warning",
        message: `Лишний пробел перед ${formatVisibleChar(expCh)} — убери его клавишей Backspace.`,
      };
    }

    // 5. Перенос строки
    if (expCh === "\n") {
      return {
        kind: "warning",
        message: "Здесь нужен перенос на новую строку — нажми Enter.",
      };
    }

    // 6. Обычная опечатка
    return {
      kind: "error",
      message: `Расхождение с образцом: введено ${formatVisibleChar(actCh)}, а нужно ${formatVisibleChar(expCh)}.`,
    };
  }

  // Всё введённое пока верно — подсказываем следующий шаг
  if (levelId === "np1" && normAct === "Привет") {
    return {
      kind: "hint",
      message:
        layout === "EN"
          ? "Отлично! Поставь Пробел и допиши «World»."
          : "Слово «Привет» верно! Поставь Пробел и переключи раскладку на EN (Alt + Shift или Win + Пробел).",
    };
  }
  if (levelId === "np1" && normAct === "Привет ") {
    return {
      kind: "hint",
      message:
        layout === "EN"
          ? "Раскладка EN активна — допиши «World» с заглавной W."
          : "Переключи раскладку на EN (Alt + Shift или Win + Пробел) и напечатай «World».",
    };
  }

  const nextFragment = normExp.slice(diff.matched.length, diff.matched.length + 18);
  if (nextFragment.length > 0 && normAct.length < normExp.length) {
    return {
      kind: "hint",
      message: `Пока всё верно (${diff.percent}%). Дальше по образцу: ${formatVisibleChar(nextFragment[0])}.`,
    };
  }

  return null;
}

/** Шаг хранится как «Что сделать||Пояснение». */
export function splitStep(step: string): { label: string; note?: string } {
  const [label, ...rest] = step.split("||");
  const note = rest.join("||").trim();
  return note ? { label: label.trim(), note } : { label: label.trim() };
}

/** «Курсор стоит…», «Сейчас в Блокноте…» — описание, а не действие: выполнять нечего. */
const DESCRIPTION_STEP = /^(Курсор|Сейчас в Блокноте|Текст в Блокноте)/;

const count = (text: string, part: string) => text.split(part).length - 1;

/** Где по одной похожести текста не понять, какой шаг сделан: вырезать, скопировать, сохранить. */
const STEPS_DONE: Record<string, (text: string, start: string) => number> = {
  np4: (t) => (t.includes("Строка 1") ? 0 : 2),
  np16: (t) => (/\b245\b/.test(t) ? 1 : 0),
  np28: (t) => (t.includes("Шаг 1") ? 0 : 2),
  np29: (t) => (t.includes("мир") ? 0 : 2),
  np30: (t, start) => (t === start ? 0 : 2),
  np31: (t) => (t.includes("музэй") ? 0 : 2),
  np32: (t) => (!t.startsWith("Список покупок:") ? 0 : t.includes("хлеб") ? 2 : 1),
  np33: (t) => (!/^Привет! +Завтра/.test(t) ? 0 : count(t.toLowerCase(), "завтра") < 2 || !t.includes("по по") ? 2 : 1),
};

/** Сколько шагов правки уже сделано. Считаем от исходного текста: он и сам похож на образец. */
function editStepsDone(levelId: string, steps: string[], text: string, start: string, expected: string): number {
  const special = STEPS_DONE[levelId];
  // Уровень могли переписать в админке: тогда приметы встроенного текста не подходят
  const builtIn = TEXT_DRILLS[levelId];
  if (special && (!builtIn || builtIn.expected === expected)) return special(text, start);

  const described = DESCRIPTION_STEP.test(steps[0] ?? "") ? 1 : 0;
  const left = (from: string) => {
    const d = diffEdit(from, expected);
    return Math.max(d.removed.length, d.added.length);
  };
  const progress = Math.max(0, 1 - left(text) / Math.max(1, left(start)));
  return described + Math.floor(progress * (steps.length - described));
}

/** Живой чек-лист шагов текущего уровня Блокнота. */
export function getNotepadChecklist(
  levelId: string,
  levelSteps: string[],
  editorText: string,
  layout: KeyboardLayout | null,
  isSolved: boolean,
  diff: ExpectedDiff | null,
  startText?: string | null,
  expected: string | null = null
): ChecklistItem[] {
  if (levelId === "np1") {
    const hasPrivet = editorText.startsWith("Привет");
    const hasSpaceAfter = editorText.startsWith("Привет ");
    const switchedToEn =
      isSolved ||
      (hasPrivet &&
        (layout === "EN" || /Привет\s+[A-Za-z]/.test(editorText)));
    const hasWorld = isSolved || editorText.trim() === "Привет World";

    const step1 = hasPrivet || isSolved;
    const step2 = (hasSpaceAfter && switchedToEn) || hasWorld;
    const step3 = hasWorld;

    return [
      {
        label: "Ввести «Привет» на русской раскладке (RU)",
        done: step1,
        active: !step1,
      },
      {
        label: "Поставить Пробел и переключить раскладку на EN",
        done: step2,
        active: step1 && !step2,
      },
      {
        label: "Дописать «World» на английской раскладке (EN)",
        done: step3,
        active: step2 && !step3,
      },
    ];
  }

  // Для остальных уровней строим чек-лист из level.steps с учётом прогресса совпадения
  const total = levelSteps.length;
  const doneCount = isSolved
    ? total
    : startText && expected && isEditLevel(startText, expected)
      ? Math.min(total - 1, editStepsDone(levelId, levelSteps, editorText, startText, expected))
    : diff && diff.percent >= 50 && total >= 2
      ? Math.min(total - 1, Math.floor((diff.percent / 100) * total))
      : 0;

  return levelSteps.map((step, idx) => ({
    ...splitStep(step),
    done: idx < doneCount,
    active: !isSolved && idx === doneCount,
  }));
}
