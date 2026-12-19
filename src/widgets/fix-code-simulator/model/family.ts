/**
 * «Семейное дерево» кода ученика: кто родитель, кто ребёнок, кто внук.
 * Строится из HTML ученика (а не из сцены), поэтому работает даже при поломанной вёрстке:
 * элементы, которые «вывалились» из родителя, помечаются как «снаружи».
 */
export type Relation = "parent" | "child" | "grandchild" | "deeper" | "outside";

export interface FamilyRow {
  label: string;
  depth: number;
  relation: Relation;
  /** Для «снаружи»: как называется элемент, внутри которого он должен был бы лежать. */
  note?: string;
}

const MAX_ROWS = 40;

export function elementLabel(el: Element): string {
  const cls = Array.from(el.classList)
    .map((c) => `.${c}`)
    .join("");
  return el.tagName.toLowerCase() + cls;
}

/** Плоский список строк дерева для отрисовки с отступами. */
export function buildFamily(html: string, focus: string): FamilyRow[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  let root: Element | null = null;
  try {
    root = doc.body.querySelector(focus);
  } catch {
    root = null;
  }
  const rows: FamilyRow[] = [];

  const walk = (el: Element, depth: number, relation: Relation) => {
    if (rows.length >= MAX_ROWS) return;
    rows.push({
      label: elementLabel(el),
      depth,
      relation,
      note: relation === "outside" && root ? `лежит рядом с ${elementLabel(root)}, а не внутри` : undefined,
    });
    // «Снаружи» — только верхний уровень, содержимое остаётся простым списком
    const next: Relation =
      relation === "parent"
        ? "child"
        : relation === "child"
          ? "grandchild"
          : relation === "outside"
            ? "outside"
            : "deeper";
    for (const c of Array.from(el.children)) walk(c, depth + 1, next);
  };

  for (const top of Array.from(doc.body.children)) {
    if (root && (top === root || top.contains(root))) {
      // Родитель может лежать не на верхнем уровне — показываем путь до него
      const chain: Element[] = [];
      for (let e: Element | null = root; e && e !== doc.body; e = e.parentElement) chain.unshift(e);
      chain.slice(0, -1).forEach((anc, i) => rows.push({ label: elementLabel(anc), depth: i, relation: "outside" }));
      walk(root, chain.length - 1, "parent");
    } else {
      walk(top, 0, root ? "outside" : "deeper");
    }
  }
  return rows;
}
