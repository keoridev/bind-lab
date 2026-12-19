/**
 * Подсказки при вводе, как в VS Code: свойства CSS, их значения и теги HTML.
 * Чистые функции над текстом и позицией курсора — легко тестируются.
 */

export type CompletionKind = "property" | "value" | "tag";

export interface CompletionItem {
  /** Что показываем в списке */
  label: string;
  /** Что вставится вместо набранного префикса */
  insert: string;
  kind: CompletionKind;
  /** Короткое пояснение справа от пункта */
  detail: string;
  /** Развёрнутое объяснение для выбранного пункта */
  doc: string;
}

export interface CompletionResult {
  items: CompletionItem[];
  /** Какой кусок текста заменит выбранный пункт */
  from: number;
  to: number;
}

interface PropDef {
  name: string;
  detail: string;
  doc: string;
  values?: { value: string; doc: string }[];
}

const px = (n: number) => ({ value: `${n}px`, doc: `Отступ ${n} пикселей.` });

const PROPS: PropDef[] = [
  {
    name: "display",
    detail: "как элемент раскладывает детей",
    doc: "Включает режим раскладки. `flex` превращает элемент в flex-контейнер: его прямые дети выстраиваются в ряд.",
    values: [
      { value: "flex", doc: "Дети встают в ряд. Пиши на РОДИТЕЛЕ, а не на тех, кого раскладываешь." },
      { value: "block", doc: "Элемент занимает всю ширину, дети идут друг под другом." },
      { value: "inline-block", doc: "Элемент ведёт себя как строка, но у него можно задать ширину и высоту." },
      { value: "grid", doc: "Сетка: дети раскладываются по строкам и колонкам." },
      { value: "none", doc: "Элемент скрыт и не занимает места." },
    ],
  },
  {
    name: "flex-direction",
    detail: "в какую сторону идут дети",
    doc: "Направление главной оси flex-контейнера: в ряд или в столбик.",
    values: [
      { value: "row", doc: "В ряд слева направо (по умолчанию)." },
      { value: "column", doc: "В столбик сверху вниз." },
      { value: "row-reverse", doc: "В ряд, но справа налево." },
      { value: "column-reverse", doc: "В столбик, но снизу вверх." },
    ],
  },
  {
    name: "justify-content",
    detail: "выравнивание по главной оси",
    doc: "Как дети распределяются вдоль главной оси. В ряду — по горизонтали.",
    values: [
      { value: "flex-start", doc: "Прижать к началу оси (по умолчанию)." },
      { value: "center", doc: "По центру." },
      { value: "flex-end", doc: "Прижать к концу оси." },
      { value: "space-between", doc: "Первый и последний у краёв, остальные поровну между ними." },
      { value: "space-around", doc: "Равные промежутки вокруг каждого элемента." },
      { value: "space-evenly", doc: "Абсолютно одинаковые промежутки, в том числе у краёв." },
    ],
  },
  {
    name: "align-items",
    detail: "выравнивание по поперечной оси",
    doc: "Как дети выравниваются поперёк главной оси. В ряду — по вертикали.",
    values: [
      { value: "stretch", doc: "Растянуть на всю высоту контейнера (по умолчанию)." },
      { value: "flex-start", doc: "Прижать к началу поперечной оси (в ряду — наверх)." },
      { value: "center", doc: "По центру поперечной оси." },
      { value: "flex-end", doc: "Прижать к концу поперечной оси (в ряду — вниз)." },
      { value: "baseline", doc: "Выровнять по базовой линии текста." },
    ],
  },
  {
    name: "gap",
    detail: "отступ между детьми",
    doc: "Промежуток между прямыми детьми flex- или grid-контейнера. Работает только на родителе.",
    values: [px(8), px(12), px(16), px(24)],
  },
  {
    name: "flex-wrap",
    detail: "переносить ли детей на новую строку",
    doc: "Что делать, если дети не помещаются в одну линию.",
    values: [
      { value: "nowrap", doc: "Не переносить: дети сжимаются или вылезают (по умолчанию)." },
      { value: "wrap", doc: "Переносить лишних на следующую строку." },
    ],
  },
  { name: "align-self", detail: "выравнивание одного ребёнка", doc: "Переопределяет align-items для одного элемента.", values: [
    { value: "flex-start", doc: "Наверх." }, { value: "center", doc: "По центру." }, { value: "flex-end", doc: "Вниз." },
  ] },
  { name: "flex", detail: "как ребёнок делит место", doc: "Сокращение для flex-grow / shrink / basis. `flex: 1` — занять всё свободное место.", values: [
    { value: "1", doc: "Забрать свою долю свободного места." }, { value: "none", doc: "Не растягиваться и не сжиматься." },
  ] },
  { name: "flex-grow", detail: "доля свободного места", doc: "Насколько элемент может растягиваться." },
  { name: "order", detail: "порядок в ряду", doc: "Меняет порядок элемента во flex-контейнере без правки HTML." },
  { name: "column-gap", detail: "отступ между колонками", doc: "Промежуток по горизонтали между детьми." },
  { name: "row-gap", detail: "отступ между строками", doc: "Промежуток по вертикали между детьми." },
  { name: "width", detail: "ширина", doc: "Ширина элемента.", values: [px(100), { value: "100%", doc: "Вся ширина родителя." }, { value: "max-content", doc: "По ширине содержимого." }] },
  { name: "height", detail: "высота", doc: "Высота элемента.", values: [px(100), { value: "100%", doc: "Вся высота родителя." }] },
  { name: "padding", detail: "внутренний отступ", doc: "Отступ между границей элемента и его содержимым.", values: [px(8), px(12), px(16)] },
  { name: "margin", detail: "внешний отступ", doc: "Отступ снаружи элемента, от соседей.", values: [px(8), px(16), { value: "0 auto", doc: "Центрировать блок с заданной шириной." }] },
  { name: "background", detail: "фон", doc: "Цвет или картинка фона." },
  { name: "color", detail: "цвет текста", doc: "Цвет текста внутри элемента." },
  { name: "border", detail: "рамка", doc: "Рамка вокруг элемента: толщина, стиль, цвет.", values: [{ value: "1px solid #ccc", doc: "Тонкая серая рамка." }] },
  { name: "border-radius", detail: "скругление углов", doc: "Радиус скругления углов.", values: [px(8), px(12), { value: "50%", doc: "Круг (для квадрата)." }] },
  { name: "font-size", detail: "размер текста", doc: "Размер шрифта.", values: [px(14), px(16), px(20)] },
  { name: "font-weight", detail: "жирность", doc: "Толщина шрифта.", values: [{ value: "400", doc: "Обычный." }, { value: "600", doc: "Полужирный." }, { value: "700", doc: "Жирный." }] },
];

const TAGS: { name: string; doc: string }[] = [
  { name: "div", doc: "Универсальный блок-контейнер." },
  { name: "span", doc: "Универсальная строчная обёртка." },
  { name: "section", doc: "Смысловая секция страницы." },
  { name: "header", doc: "Шапка страницы или секции." },
  { name: "nav", doc: "Блок навигации." },
  { name: "article", doc: "Самостоятельная карточка или статья." },
  { name: "ul", doc: "Маркированный список." },
  { name: "li", doc: "Пункт списка." },
  { name: "h2", doc: "Заголовок второго уровня." },
  { name: "h3", doc: "Заголовок третьего уровня." },
  { name: "p", doc: "Абзац текста." },
  { name: "a", doc: "Ссылка." },
  { name: "button", doc: "Кнопка." },
  { name: "img", doc: "Картинка." },
];

const IDENT = /[a-zA-Z-]/;

/** Внутри ли фигурных скобок CSS (то есть в блоке объявлений)? */
function insideBlock(value: string, caret: number): boolean {
  const before = value.slice(0, caret);
  return before.lastIndexOf("{") > before.lastIndexOf("}");
}

function prefixBefore(value: string, caret: number): { prefix: string; from: number } {
  let from = caret;
  while (from > 0 && IDENT.test(value[from - 1])) from -= 1;
  return { prefix: value.slice(from, caret), from };
}

function match<T extends { label: string }>(items: T[], prefix: string): T[] {
  if (!prefix) return items;
  const p = prefix.toLowerCase();
  const starts = items.filter((i) => i.label.toLowerCase().startsWith(p));
  const rest = items.filter((i) => !i.label.toLowerCase().startsWith(p) && i.label.toLowerCase().includes(p));
  return [...starts, ...rest];
}

function cssCompletions(value: string, caret: number, force: boolean): CompletionResult | null {
  if (!insideBlock(value, caret)) return null;
  const lineFrom = value.lastIndexOf("\n", caret - 1) + 1;
  const line = value.slice(lineFrom, caret);
  const colon = line.lastIndexOf(":");

  // Значение: после «свойство:»
  if (colon !== -1) {
    const prop = /([a-z-]+)\s*$/.exec(line.slice(0, colon))?.[1];
    const def = PROPS.find((p) => p.name === prop);
    if (!def?.values) return null;
    const afterColon = line.slice(colon + 1);
    const { prefix, from } = prefixBefore(value, caret);
    // не предлагаем, если значение уже дописано пробелом после слова
    if (/;\s*$/.test(afterColon)) return null;
    if (/\S\s+$/.test(afterColon) && !force) return null;
    const hasSemicolon = value[caret] === ";";
    const items = match(
      def.values.map((v) => ({
        label: v.value,
        insert: v.value + (hasSemicolon ? "" : ";"),
        kind: "value" as const,
        detail: prop!,
        doc: v.doc,
      })),
      prefix,
    );
    if (!items.length) return null;
    if (!prefix && !force && !/:\s*$/.test(line)) return null;
    return { items, from, to: caret };
  }

  // Свойство: в начале строки объявления
  const { prefix, from } = prefixBefore(value, caret);
  if (line.slice(0, line.length - prefix.length).trim() !== "" && !/[;{]\s*$/.test(line.slice(0, line.length - prefix.length))) {
    return null;
  }
  if (!prefix && !force) return null;
  const items = match(
    PROPS.map((p) => ({
      label: p.name,
      insert: `${p.name}: `,
      kind: "property" as const,
      detail: p.detail,
      doc: p.doc,
    })),
    prefix,
  );
  return items.length ? { items, from, to: caret } : null;
}

function htmlCompletions(value: string, caret: number): CompletionResult | null {
  const lt = value.lastIndexOf("<", caret - 1);
  if (lt === -1) return null;
  const typed = value.slice(lt + 1, caret);
  if (!/^[a-zA-Z0-9]*$/.test(typed)) return null;
  const items = match(
    TAGS.map((t) => ({ label: t.name, insert: t.name, kind: "tag" as const, detail: "тег", doc: t.doc })),
    typed,
  );
  return items.length ? { items, from: lt + 1, to: caret } : null;
}

/**
 * Что предложить в позиции курсора. `force` — явный вызов (Ctrl + Пробел):
 * тогда подсказки показываются даже без набранной буквы.
 */
export function getCompletions(
  value: string,
  caret: number,
  language: "html" | "css",
  force = false,
): CompletionResult | null {
  const result = language === "css" ? cssCompletions(value, caret, force) : htmlCompletions(value, caret);
  if (!result) return null;
  // Единственный пункт, который уже полностью набран, — нечего подсказывать
  const typed = value.slice(result.from, result.to);
  if (result.items.length === 1 && result.items[0].kind !== "property" && result.items[0].label === typed) return null;
  return result;
}

/** Все свойства — нужны для тестов и справки. */
export const CSS_PROPERTY_NAMES = PROPS.map((p) => p.name);
