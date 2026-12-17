import { describe, expect, it } from "vitest";
import { describe as describeEl, runChecks } from "./runChecks";
import type { Check } from "./types";

function docOf(body: string, css = ""): Document {
  const doc = document.implementation.createHTMLDocument("t");
  doc.head.innerHTML = `<style>${css}</style>`;
  doc.body.innerHTML = body;
  return doc;
}

function failures(doc: Document, checks: Check[]): string[] {
  const r = runChecks(doc, checks);
  return r.ok ? [] : r.failures;
}

describe("child: родитель / ребёнок / внук", () => {
  const check: Check = { type: "child", parent: ".card", child: ".btn" };

  it("засчитывает прямого ребёнка", () => {
    const doc = docOf(`<div class="card"><a class="btn"></a></div>`);
    expect(failures(doc, [check])).toEqual([]);
  });

  it("узнаёт внука и называет промежуточный элемент", () => {
    const doc = docOf(
      `<div class="card"><div class="wrap"><a class="btn"></a></div></div>`
    );
    const [msg] = failures(doc, [check]);
    expect(msg).toMatch(/не прямой ребёнок/);
    expect(msg).toMatch(/div\.wrap/);
    expect(msg).toMatch(/внук/);
  });

  it("узнаёт элемент после закрывающего тега родителя", () => {
    const doc = docOf(`<div class="card"></div><a class="btn">Кнопка</a>`);
    const [msg] = failures(doc, [check]);
    expect(msg).toMatch(/вне \.card/);
    expect(msg).toMatch(/после его закрывающего тега/);
  });

  it("сообщает, если элемента или родителя нет", () => {
    expect(failures(docOf(`<div class="card"></div>`), [check])[0]).toMatch(
      /Не найден элемент \.btn/
    );
    expect(failures(docOf(`<a class="btn"></a>`), [check])[0]).toMatch(
      /Не найден элемент \.card/
    );
  });

  it("с all проверяет каждый элемент", () => {
    const doc = docOf(
      `<ul class="menu"><li class="item">A</li></ul><li class="item">Контакты</li>`
    );
    const [msg] = failures(doc, [
      { type: "child", parent: ".menu", child: ".item", all: true },
    ]);
    expect(msg).toMatch(/Контакты/);
    // без all достаточно первого совпадения
    expect(
      failures(doc, [{ type: "child", parent: ".menu", child: ".item" }])
    ).toEqual([]);
  });
});

describe("order и childrenCount", () => {
  it("ловит перепутанный порядок прямых детей", () => {
    const doc = docOf(
      `<section class="s"><p class="lead"></p><h2 class="title"></h2></section>`
    );
    const [msg] = failures(doc, [
      { type: "order", parent: ".s", selectors: [".title", ".lead"] },
    ]);
    expect(msg).toMatch(/\.lead должен идти после \.title/);
  });

  it("принимает верный порядок", () => {
    const doc = docOf(
      `<section class="s"><h2 class="title"></h2><p class="lead"></p></section>`
    );
    expect(
      failures(doc, [
        { type: "order", parent: ".s", selectors: [".title", ".lead"] },
      ])
    ).toEqual([]);
  });

  it("считает только прямых детей", () => {
    const doc = docOf(
      `<ul class="m"><li class="i"></li><div><li class="i"></li></div></ul>`
    );
    expect(
      failures(doc, [
        { type: "childrenCount", parent: ".m", selector: ".i", count: 2 },
      ])[0]
    ).toMatch(/сейчас 1/);
  });
});

describe("parentMatches", () => {
  it("ловит ссылку прямо в списке и принимает ссылку в li", () => {
    const bad = docOf(`<ul class="nav"><a class="link">A</a></ul>`);
    expect(
      failures(bad, [{ type: "parentMatches", selector: ".link", parent: "li" }])[0]
    ).toMatch(/лежит прямо в ul\.nav, а должен лежать в li/);
    const good = docOf(`<ul class="nav"><li><a class="link">A</a></li></ul>`);
    expect(
      failures(good, [{ type: "parentMatches", selector: ".link", parent: "li" }])
    ).toEqual([]);
  });
});

describe("describe", () => {
  it("даёт короткое имя с текстом", () => {
    const doc = docOf(`<li class="item big">Контакты</li>`);
    expect(describeEl(doc.querySelector("li")!)).toBe("<li.item> «Контакты»");
  });
});

describe("результат", () => {
  it("не дублирует одинаковые причины", () => {
    const doc = docOf(``);
    const checks: Check[] = [
      { type: "child", parent: ".a", child: ".b" },
      { type: "child", parent: ".a", child: ".b" },
    ];
    expect(failures(doc, checks)).toHaveLength(1);
  });
});
