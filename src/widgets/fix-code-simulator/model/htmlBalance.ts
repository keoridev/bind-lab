/**
 * Проверка парности тегов по исходному HTML. Браузер молча «чинит» разметку, поэтому
 * по DOM нельзя понять, что тег забыли закрыть, — ищем это в тексте и объясняем по-человечески.
 */

const VOID_TAGS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
]);

interface OpenTag {
  name: string;
  line: number;
}

export function diagnoseHtml(html: string): string[] {
  const source = html.replace(/<!--[\s\S]*?-->/g, (m) =>
    m.replace(/[^\n]/g, " "),
  );
  const re = /<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^<>"'])*)>/g;
  const stack: OpenTag[] = [];
  const problems: string[] = [];
  let m: RegExpExecArray | null;

  while ((m = re.exec(source)) !== null) {
    const closing = m[1] === "/";
    const name = m[2].toLowerCase();
    const line = source.slice(0, m.index).split("\n").length;
    if (VOID_TAGS.has(name) || m[3].trimEnd().endsWith("/")) continue;

    if (!closing) {
      stack.push({ name, line });
      continue;
    }
    const idx = stack.map((t) => t.name).lastIndexOf(name);
    if (idx === -1) {
      problems.push(
        `Лишний закрывающий тег </${name}> в строке ${line}: у него нет открывающего <${name}>.`,
      );
      continue;
    }
    // всё, что открыто после нужного тега, осталось незакрытым
    for (const skipped of stack.splice(idx + 1)) {
      problems.push(
        `Тег <${skipped.name}> из строки ${skipped.line} не закрыт до </${name}> в строке ${line}.`,
      );
    }
    stack.pop();
  }

  for (const open of stack) {
    problems.push(`Тег <${open.name}> из строки ${open.line} так и не закрыт.`);
  }
  return problems;
}
