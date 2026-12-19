import { describe, expect, it } from "vitest";
import { buildDomTree } from "./domTree";

describe("buildDomTree (роли родитель / ребёнок / внук / снаружи)", () => {
  it("размечает родителя, прямого ребёнка, внука и выпавший элемент", () => {
    const html = `
      <div class="card">
        <div class="body">
          <p class="text">Привет</p>
        </div>
      </div>
      <button class="btn">Снаружи</button>
    `;
    const tree = buildDomTree(html, ".card");
    expect(tree).toHaveLength(2);
    expect(tree[0].role).toBe("parent");
    expect(tree[0].children[0].role).toBe("child");
    expect(tree[0].children[0].children[0].role).toBe("grandchild");
    expect(tree[1].role).toBe("outside");
  });

  it("не падает на некорректном селекторе focus", () => {
    const tree = buildDomTree(`<div class="box">OK</div>`, "???invalid");
    expect(tree).toHaveLength(1);
    expect(tree[0].role).toBe("outside");
  });
});
