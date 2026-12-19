import { describe, expect, it } from "vitest";
import { getCompletions } from "./completions";

const css = (v: string) => getCompletions(v, v.length, "css");

describe("подсказки CSS как в VS Code", () => {
  it("по первым буквам предлагает свойства с пояснением", () => {
    const r = css(".a {\n  dis");
    expect(r?.items[0]).toMatchObject({ label: "display", insert: "display: ", kind: "property" });
    expect(r?.items[0].doc).toContain("flex");
    expect(r?.from).toBe(".a {\n  ".length);
  });

  it("после «display:» предлагает flex и объясняет, где его писать", () => {
    const r = css(".a {\n  display: ");
    expect(r?.items.map((i) => i.label)).toContain("flex");
    expect(r?.items.find((i) => i.label === "flex")?.doc).toContain("РОДИТЕЛЕ");
  });

  it("значение вставляется вместе с точкой с запятой", () => {
    const r = css(".a {\n  display: fl");
    expect(r?.items[0]).toMatchObject({ label: "flex", insert: "flex;" });
  });

  it("не дублирует «;», если он уже стоит после курсора", () => {
    const v = ".a {\n  display: fl;\n}";
    const r = getCompletions(v, v.indexOf(";"), "css");
    expect(r?.items[0].insert).toBe("flex");
  });

  it("justify-content: предлагает space-between и объясняет", () => {
    const r = css(".a {\n  justify-content: sp");
    const labels = r!.items.map((i) => i.label);
    expect(labels).toEqual(expect.arrayContaining(["space-between", "space-around", "space-evenly"]));
  });

  it("вне фигурных скобок (селектор) ничего не предлагает", () => {
    expect(css("dis")).toBeNull();
    expect(css(".a { color: red }\n.b")).toBeNull();
  });

  it("Ctrl+Пробел показывает все свойства на пустой строке", () => {
    const v = ".a {\n  ";
    expect(getCompletions(v, v.length, "css")).toBeNull();
    expect(getCompletions(v, v.length, "css", true)?.items.length).toBeGreaterThan(10);
  });

  it("не предлагает, когда слово уже набрано целиком", () => {
    expect(css(".a {\n  display: flex")).toBeNull();
  });

  it("HTML: после «<» предлагает теги", () => {
    const r = getCompletions("<di", 3, "html");
    expect(r?.items[0].label).toBe("div");
    expect(r?.from).toBe(1);
  });

  it("HTML: в тексте без «<» подсказок нет", () => {
    expect(getCompletions("привет", 6, "html")).toBeNull();
  });
});
