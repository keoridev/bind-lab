export type DomNodeRole = "parent" | "child" | "grandchild" | "outside";

export interface DomTreeNode {
  id: string;
  tag: string;
  className: string;
  textPreview: string;
  role: DomNodeRole;
  depth: number;
  children: DomTreeNode[];
}

function getDirectText(el: Element): string {
  let text = "";
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 3) {
      text += child.textContent ?? "";
    }
  }
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 28 ? `${clean.slice(0, 27)}…` : clean;
}

/**
 * Разбирает HTML ученика в дерево узлов с ролями относительно `focus`:
 * - `parent` — главный контейнер (`focus`)
 * - `child` — прямой ребёнок контейнера (на него действуют flex и gap родителя)
 * - `grandchild` — лежит внутри ребёнка (глубина 2+)
 * - `outside` — оказался снаружи родителя (частая ошибка при рано закрытом </div>)
 */
export function buildDomTree(html: string, focusSelector: string): DomTreeNode[] {
  if (typeof DOMParser === "undefined") return [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  let focusEl: Element | null = null;
  try {
    focusEl = doc.body.querySelector(focusSelector);
  } catch {
    focusEl = null;
  }

  let seq = 0;

  function resolveRole(el: Element): DomNodeRole {
    if (!focusEl) return "outside";
    if (el === focusEl) return "parent";
    if (el.parentElement === focusEl) return "child";
    if (focusEl.contains(el)) return "grandchild";
    return "outside";
  }

  function walk(el: Element, depth: number): DomTreeNode {
    seq += 1;
    return {
      id: `n-${seq}`,
      tag: el.tagName.toLowerCase(),
      className: (el.getAttribute("class") ?? "").trim(),
      textPreview: getDirectText(el),
      role: resolveRole(el),
      depth,
      children: Array.from(el.children).map((c) => walk(c, depth + 1)),
    };
  }

  return Array.from(doc.body.children).map((el) => walk(el, 0));
}
