import {
  getFixcodeOverride,
  getLevelContentRow,
  isBuiltInLevel,
  LevelContentDataSchema,
  makeCustomLevelId,
  NotepadDrillSchema,
  type EditableTopic,
  type LevelContentData,
  type TopicLevel,
} from "@/entities/level";
import { getTextDrill, TEXT_DRILLS } from "@/widgets/dual-workspace";
import {
  AdminFixCodeSchema,
  CheckSchema,
  FIXCODE_TASKS,
  targetCode,
  type Check,
} from "@/widgets/fix-code-simulator";

/** Черновик формы админки: все поля — строки/флаги, как их видит человек. */
export interface Draft {
  id: string;
  topic: EditableTopic;
  /** Уровень создан в админке (его можно удалить целиком) */
  isCustom: boolean;
  /** Ещё ни разу не сохранён */
  isNew: boolean;
  title: string;
  desc: string;
  life: string;
  comboLabel: string;
  stageLabel: string;
  stepsText: string;
  // Блокнот: «было → стало»
  hasDrill: boolean;
  source: string;
  start: string;
  expected: string;
  looseSpaces: boolean;
  // Почини код
  goal: string;
  focus: string;
  editHtml: boolean;
  editCss: boolean;
  starterHtml: string;
  starterCss: string;
  solutionHtml: string;
  solutionCss: string;
  hintsText: string;
  explanation: string;
  checksText: string;
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

const EMPTY_FIXCODE = {
  goal: "",
  focus: "",
  editHtml: true,
  editCss: false,
  starterHtml: "",
  starterCss: "",
  solutionHtml: "",
  solutionCss: "",
  hintsText: "",
  explanation: "",
  checksText: "[]",
};

const EMPTY_DRILL = { hasDrill: false, source: "", start: "", expected: "", looseSpaces: false };

function fixcodeFields(levelId: string) {
  const override = AdminFixCodeSchema.safeParse(getFixcodeOverride(levelId));
  const task = override.success ? { ...override.data, levelId } : FIXCODE_TASKS[levelId];
  if (!task) return EMPTY_FIXCODE;
  const solution = override.success ? override.data.solution : (targetCode(task) ?? task.starter);
  return {
    goal: task.goal,
    focus: task.focus,
    editHtml: task.editable.html,
    editCss: task.editable.css,
    starterHtml: task.starter.html,
    starterCss: task.starter.css,
    solutionHtml: solution.html,
    solutionCss: solution.css,
    hintsText: task.hints.join("\n"),
    explanation: task.explanation,
    checksText: JSON.stringify(task.checks, null, 2),
  };
}

/** Черновик из текущего уровня (с уже сохранёнными правками). */
export function draftFromLevel(level: TopicLevel, topic: EditableTopic): Draft {
  const row = getLevelContentRow(level.id);
  const drill = topic === "notepad" ? getTextDrill(level.id) : undefined;
  return {
    id: level.id,
    topic,
    isCustom: row?.is_custom ?? !isBuiltInLevel(level.id),
    isNew: false,
    title: level.title,
    desc: level.desc,
    life: level.life,
    comboLabel: level.comboLabel,
    stageLabel: level.stageLabel ?? "",
    stepsText: level.steps.join("\n"),
    ...(drill
      ? { hasDrill: true, source: drill.source, start: drill.start, expected: drill.expected, looseSpaces: !!drill.looseSpaces }
      : EMPTY_DRILL),
    ...(topic === "fixcode" ? fixcodeFields(level.id) : EMPTY_FIXCODE),
  };
}

/** Заготовка нового уровня — сразу рабочая, чтобы было от чего оттолкнуться. */
export function newDraft(topic: EditableTopic, stageLabel = ""): Draft {
  const base = {
    id: makeCustomLevelId(topic),
    topic,
    isCustom: true,
    isNew: true,
    stageLabel,
    ...EMPTY_DRILL,
    ...EMPTY_FIXCODE,
  };
  if (topic === "notepad") {
    return {
      ...base,
      title: "Новый уровень",
      desc: "Исправь текст в Блокноте так, чтобы получилось, как в образце.",
      life: "Быстрая правка текста без лишних движений.",
      comboLabel: "Ctrl + ←/→",
      stepsText: "Поставь курсор в нужное место||Мышью или стрелками — как удобно.\nДопиши недостающее слово.",
      hasDrill: true,
      source: "Ожидаемый результат:\nЯ люблю летние каникулы",
      start: "Я люблю каникулы|",
      expected: "Я люблю летние каникулы",
    };
  }
  return {
    ...base,
    title: "Новая задача",
    desc: "Коробки должны стоять в одну строку. Сейчас они друг под другом.",
    life: "Ряды карточек, меню и кнопок собираются именно так.",
    comboLabel: "CSS",
    stepsText: "Найди родителя, внутри которого лежат коробки.\nСделай его flex-контейнером и нажми «Проверить».",
    goal: "Итог: три коробки стоят в одной строке.",
    focus: ".row",
    editHtml: false,
    editCss: true,
    starterHtml: `<div class="row">\n  <div class="box">1</div>\n  <div class="box">2</div>\n  <div class="box">3</div>\n</div>`,
    starterCss: `.row {\n  padding: 12px;\n  border: 2px solid #8b5cf6;\n}\n.box {\n  width: 60px;\n  height: 60px;\n  background: #ede9fe;\n}`,
    solutionHtml: `<div class="row">\n  <div class="box">1</div>\n  <div class="box">2</div>\n  <div class="box">3</div>\n</div>`,
    solutionCss: `.row {\n  display: flex;\n  gap: 8px;\n  padding: 12px;\n  border: 2px solid #8b5cf6;\n}\n.box {\n  width: 60px;\n  height: 60px;\n  background: #ede9fe;\n}`,
    hintsText: "Смотри на .row — это родитель коробок.\nВ ряд детей ставит display: flex на родителе.",
    explanation: "display: flex включается на родителе и выстраивает его прямых детей в ряд.",
    checksText: JSON.stringify([{ type: "sameRow", selectors: [".box"] }], null, 2),
  };
}

/** Разбор JSON проверок: null и текст ошибки, если не получилось. */
export function parseChecks(text: string): { checks: Check[] | null; error: string | null } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { checks: null, error: `JSON не читается: ${(e as Error).message}` };
  }
  if (!Array.isArray(raw) || raw.length === 0) return { checks: null, error: "Нужен массив хотя бы с одной проверкой" };
  const out: Check[] = [];
  for (let i = 0; i < raw.length; i++) {
    const parsed = CheckSchema.safeParse(raw[i]);
    if (!parsed.success) {
      return { checks: null, error: `Проверка №${i + 1}: ${parsed.error.issues[0]?.message ?? "не подходит"}` };
    }
    out.push(parsed.data);
  }
  return { checks: out, error: null };
}

/** Собирает данные для базы. errors — что исправить перед сохранением. */
export function draftToData(d: Draft): { data: LevelContentData | null; errors: string[] } {
  const errors: string[] = [];
  const data: LevelContentData = {
    title: d.title,
    desc: d.desc,
    life: d.life,
    comboLabel: d.comboLabel,
    steps: lines(d.stepsText),
    ...(d.stageLabel.trim() ? { stageLabel: d.stageLabel.trim() } : {}),
  };

  if (d.topic === "notepad" && d.hasDrill) {
    const drill = NotepadDrillSchema.safeParse({
      source: d.source,
      start: d.start,
      expected: d.expected,
      ...(d.looseSpaces ? { looseSpaces: true } : {}),
    });
    if (drill.success) {
      data.drill = drill.data;
      if (drill.data.start.replace("|", "") === drill.data.expected) {
        errors.push("Стартовый текст уже совпадает с ожидаемым — уровень решится сам.");
      }
    } else errors.push(...drill.error.issues.map((i) => i.message));
  }

  if (d.topic === "fixcode") {
    const { checks, error } = parseChecks(d.checksText);
    if (error) errors.push(error);
    const task = AdminFixCodeSchema.safeParse({
      editable: { html: d.editHtml, css: d.editCss },
      starter: { html: d.starterHtml, css: d.starterCss },
      solution: { html: d.solutionHtml, css: d.solutionCss },
      goal: d.goal,
      focus: d.focus,
      hints: lines(d.hintsText),
      explanation: d.explanation,
      checks: checks ?? [],
    });
    if (!d.editHtml && !d.editCss) errors.push("Разреши править хотя бы HTML или CSS.");
    if (task.success) data.fixcode = task.data;
    else if (!error) {
      errors.push(
        ...task.error.issues.map((i) => {
          const path = i.path.join(".");
          if (path === "hints") return "Подсказок нужно 2–3 (по одной на строку).";
          if (path === "goal") return "Нужна цель задачи.";
          if (path === "focus") return "Нужен селектор родителя для «Коробок» (например .row).";
          if (path === "explanation") return "Нужно объяснение «почему так работает».";
          return `${path}: ${i.message}`;
        }),
      );
    }
    if (d.topic === "fixcode" && !d.stageLabel.trim()) errors.push("Выбери этап для задачи.");
  }

  const base = LevelContentDataSchema.safeParse(data);
  if (!base.success) errors.push(...base.error.issues.map((i) => i.message));
  return { data: errors.length ? null : data, errors: [...new Set(errors)] };
}

/** Есть ли у встроенного уровня своя логика (np1–np16): тогда правятся только тексты. */
export function hasBuiltInLogic(d: Draft): boolean {
  return d.topic === "notepad" && isBuiltInLevel(d.id) && !TEXT_DRILLS[d.id];
}
