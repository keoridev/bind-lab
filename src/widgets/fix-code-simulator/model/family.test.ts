import { describe, expect, it } from "vitest";
import { buildFamily } from "./family";

describe("семейное дерево кода", () => {
  it("помечает родителя, детей и внуков", () => {
    const rows = buildFamily(
      `<div class="card"><h3 class="t">A<b>x</b></h3><button class="btn">B</button></div>`,
      ".card",
    );
    expect(rows.map((r) => [r.label, r.relation])).toEqual([
      ["div.card", "parent"],
      ["h3.t", "child"],
      ["b", "grandchild"],
      ["button.btn", "child"],
    ]);
  });

  it("элемент, выпавший из родителя, помечается «снаружи» с пояснением", () => {
    const rows = buildFamily(
      `<div class="card"><h3>A</h3></div><button class="btn">B</button>`,
      ".card",
    );
    const btn = rows.find((r) => r.label === "button.btn");
    expect(btn?.relation).toBe("outside");
    expect(btn?.note).toContain("div.card");
  });

  it("не падает на пустом HTML и неверном селекторе", () => {
    expect(buildFamily("", ".card")).toEqual([]);
    expect(buildFamily("<p>x</p>", "[[[")).toHaveLength(1);
  });
});
