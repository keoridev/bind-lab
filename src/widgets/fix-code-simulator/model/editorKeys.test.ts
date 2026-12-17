import { describe, expect, it } from "vitest";
import { applyEditorKey, type EditorState } from "./editorKeys";

const at = (value: string, start = value.length, end = start): EditorState => ({
  value,
  start,
  end,
});

describe("Tab", () => {
  it("вставляет два пробела", () => {
    expect(applyEditorKey(at("a"), { key: "Tab" }, "css")).toEqual(at("a  "));
  });

  it("сдвигает все выделенные строки и Shift+Tab возвращает", () => {
    const text = "a\nb";
    const indented = applyEditorKey(at(text, 0, text.length), { key: "Tab" }, "css")!;
    expect(indented.value).toBe("  a\n  b");
    const back = applyEditorKey(indented, { key: "Tab", shiftKey: true }, "css")!;
    expect(back.value).toBe(text);
  });
});

describe("Enter", () => {
  it("сохраняет отступ текущей строки", () => {
    const r = applyEditorKey(at("  color: red;"), { key: "Enter" }, "css")!;
    expect(r.value).toBe("  color: red;\n  ");
    expect(r.start).toBe(r.value.length);
  });

  it("раскрывает пару фигурных скобок", () => {
    const r = applyEditorKey(at(".a {}", 4), { key: "Enter" }, "css")!;
    expect(r.value).toBe(".a {\n  \n}");
    expect(r.start).toBe(7);
  });

  it("между тегами делает вложенную строку", () => {
    const r = applyEditorKey(at("<div></div>", 5), { key: "Enter" }, "html")!;
    expect(r.value).toBe("<div>\n  \n</div>");
    expect(r.start).toBe(8);
  });

  it("после открывающего тега добавляет вложенность, после закрывающего нет", () => {
    expect(applyEditorKey(at("<ul>"), { key: "Enter" }, "html")!.value).toBe(
      "<ul>\n  "
    );
    expect(
      applyEditorKey(at("<li>A</li>"), { key: "Enter" }, "html")!.value
    ).toBe("<li>A</li>\n");
    expect(applyEditorKey(at("<br>"), { key: "Enter" }, "html")!.value).toBe(
      "<br>\n"
    );
  });
});

describe("парные символы", () => {
  it("добавляет закрывающую скобку и ставит курсор внутрь", () => {
    const r = applyEditorKey(at(".a "), { key: "{" }, "css")!;
    expect(r.value).toBe(".a {}");
    expect(r.start).toBe(4);
  });

  it("перешагивает уже стоящую закрывающую", () => {
    const r = applyEditorKey(at("()", 1), { key: ")" }, "css")!;
    expect(r).toEqual({ value: "()", start: 2, end: 2 });
  });

  it("Backspace стирает пару целиком", () => {
    const r = applyEditorKey(at("{}", 1), { key: "Backspace" }, "css")!;
    expect(r.value).toBe("");
  });

  it("оборачивает выделение", () => {
    const r = applyEditorKey(at("ab", 0, 2), { key: '"' }, "html")!;
    expect(r.value).toBe('"ab"');
  });

  it("не удваивает апостроф после буквы", () => {
    expect(applyEditorKey(at("don"), { key: "'" }, "html")).toBeNull();
  });

  it("не трогает скобку перед текстом", () => {
    expect(applyEditorKey(at("ab", 0), { key: "(" }, "css")).toBeNull();
  });
});

describe("автозакрытие тега", () => {
  it("закрывает обычный тег", () => {
    const r = applyEditorKey(at('<div class="a"'), { key: ">" }, "html")!;
    expect(r.value).toBe('<div class="a"></div>');
    expect(r.start).toBe('<div class="a">'.length);
  });

  it("не закрывает void-теги и закрывающие теги", () => {
    expect(applyEditorKey(at("<br"), { key: ">" }, "html")).toBeNull();
    expect(applyEditorKey(at("</div"), { key: ">" }, "html")).toBeNull();
  });

  it("в CSS не срабатывает", () => {
    expect(applyEditorKey(at("a"), { key: ">" }, "css")).toBeNull();
  });
});
