export type LabLanguage = "html" | "python" | "js" | "symbols";

export interface CodeSnippet {
  id: string;
  title: string;
  code: string;
}

export const LANGUAGE_LABELS: Record<LabLanguage, string> = {
  html: "HTML/CSS",
  python: "Python",
  js: "JS/TS",
  symbols: "Символы",
};

export const LANGUAGE_ORDER: LabLanguage[] = [
  "html",
  "python",
  "js",
  "symbols",
];

/** Только ASCII: набор должен работать на любой раскладке. Отступы — пробелами. */
export const SNIPPETS: Record<LabLanguage, CodeSnippet[]> = {
  html: [
    {
      id: "html-card",
      title: "Карточка",
      code: `<div class="card">
  <h2>Title</h2>
  <p>Hello, world!</p>
</div>`,
    },
    {
      id: "css-flex",
      title: "Flex-ряд",
      code: `.row {
  display: flex;
  gap: 16px;
  align-items: center;
}`,
    },
    {
      id: "html-list",
      title: "Список ссылок",
      code: `<ul class="menu">
  <li><a href="/">Home</a></li>
  <li><a href="/about">About</a></li>
</ul>`,
    },
    {
      id: "css-center",
      title: "Центрирование",
      code: `.box {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}`,
    },
  ],
  python: [
    {
      id: "py-fn",
      title: "Функция",
      code: `def greet(name):
    return "Hello, " + name`,
    },
    {
      id: "py-loop",
      title: "Цикл",
      code: `for i in range(3):
    if i % 2 == 0:
        print(i)`,
    },
    {
      id: "py-dict",
      title: "Словарь",
      code: `user = {"name": "Ann", "age": 21}
print(user["name"])`,
    },
    {
      id: "py-class",
      title: "Класс",
      code: `class Counter:
    def __init__(self):
        self.value = 0

    def inc(self):
        self.value += 1`,
    },
  ],
  js: [
    {
      id: "js-arrow",
      title: "Стрелочная функция",
      code: `const sum = (a, b) => {
  return a + b;
};`,
    },
    {
      id: "js-map",
      title: "map / filter",
      code: `const evens = [1, 2, 3, 4]
  .filter((n) => n % 2 === 0)
  .map((n) => n * 10);`,
    },
    {
      id: "ts-type",
      title: "Тип TS",
      code: `type User = {
  id: number;
  name: string;
};`,
    },
    {
      id: "ts-interface",
      title: "Интерфейс",
      code: `interface Props {
  title: string;
  items: string[];
  onSelect?: (id: number) => void;
}`,
    },
  ],
  symbols: [
    {
      id: "sym-arrows",
      title: "=> и ->",
      code: `const f = (x) => x * 2;
const g = async () => await f(1);
items.map((i) => i.id);`,
    },
    {
      id: "sym-brackets",
      title: "{} [] ()",
      code: `const a = [1, 2, 3];
const o = { a: [a[0]], b: (a.length) };
if (o.b > 2) { run(o); }`,
    },
    {
      id: "sym-logic",
      title: "&& || ?? ::",
      code: `ok = a && b || c;
name = user ?? "guest";
p::before { content: ""; }`,
    },
    {
      id: "sym-quotes",
      title: "Кавычки и `",
      code: `const s = 'one' + "two";
const t = \`sum: \${a + b}\`;
const re = /[a-z]+/;`,
    },
  ],
};
