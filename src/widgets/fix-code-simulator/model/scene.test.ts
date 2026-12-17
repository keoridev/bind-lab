import { describe, expect, it } from "vitest";
import { boxesCss, SCENE_SANDBOX, SCENE_SRCDOC, syncScene } from "./scene";

function sceneDoc(): Document {
  return new DOMParser().parseFromString(SCENE_SRCDOC, "text/html");
}

describe("живая сцена", () => {
  it("изолирована: нет allow-scripts, в CSP запрещено всё лишнее", () => {
    expect(SCENE_SANDBOX).toBe("allow-same-origin");
    expect(SCENE_SANDBOX).not.toContain("allow-scripts");
    expect(SCENE_SRCDOC).toContain("default-src 'none'");
  });

  it("записывает HTML и CSS ученика", () => {
    const doc = sceneDoc();
    const ok = syncScene(doc, {
      html: `<p class="x">hi</p>`,
      css: ".x{color:red}",
      showBoxes: false,
      focus: ".x",
    });
    expect(ok).toBe(true);
    expect(doc.querySelector(".x")?.textContent).toBe("hi");
    expect(doc.getElementById("user")?.textContent).toBe(".x{color:red}");
    expect(doc.getElementById("boxes")?.textContent).toBe("");
  });

  it("включает и выключает подсветку «Коробки»", () => {
    const doc = sceneDoc();
    const input = { html: "<div class='c'></div>", css: "", focus: ".c" };
    syncScene(doc, { ...input, showBoxes: true });
    expect(doc.getElementById("boxes")?.textContent).toBe(boxesCss(".c"));
    syncScene(doc, { ...input, showBoxes: false });
    expect(doc.getElementById("boxes")?.textContent).toBe("");
  });

  it("не пересоздаёт DOM, если HTML не менялся", () => {
    const doc = sceneDoc();
    const input = { html: "<b id='k'>1</b>", css: "", showBoxes: false, focus: "b" };
    syncScene(doc, input);
    const node = doc.getElementById("k");
    syncScene(doc, { ...input, css: "b{color:red}" });
    expect(doc.getElementById("k")).toBe(node);
  });

  it("без документа возвращает false", () => {
    expect(
      syncScene(null, { html: "", css: "", showBoxes: false, focus: "a" })
    ).toBe(false);
  });
});

describe("подсветка", () => {
  it("различает родителя, детей и внуков", () => {
    const css = boxesCss(".row");
    expect(css).toContain(".row{outline:2px solid");
    expect(css).toContain(".row > *{outline:2px dashed");
    expect(css).toContain(".row > * > *{outline:1px dotted");
  });
});
