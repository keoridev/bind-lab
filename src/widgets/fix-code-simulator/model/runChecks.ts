import type { Check, CheckResult } from "./types";

/**
 * Проверка решения по живому DOM: структура (родитель/ребёнок/порядок)
 * и раскладка (вычисленные стили и реальные прямоугольники элементов).
 * При сбое возвращает понятную причину, а не просто «неверно».
 */

const FLEXISH = new Set(["flex", "inline-flex", "grid", "inline-grid"]);

function styleOf(el: Element): CSSStyleDeclaration {
  const view = el.ownerDocument.defaultView ?? window;
  return view.getComputedStyle(el);
}

function displayOf(el: Element): string {
  return styleOf(el).display;
}

function isFlexish(el: Element): boolean {
  return FLEXISH.has(displayOf(el));
}

function qs(doc: Document, selector: string): Element | null {
  return doc.querySelector(selector);
}

function qsa(doc: Document, selector: string): Element[] {
  return Array.from(doc.querySelectorAll(selector));
}

/** `<li.item> «Контакты»` — короткое имя элемента для сообщений. */
export function describe(el: Element): string {
  const tag = el.tagName.toLowerCase();
  const cls = Array.from(el.classList)[0];
  const name = cls ? `${tag}.${cls}` : tag;
  const text = (el.textContent ?? "").trim().replace(/\s+/g, " ");
  const short = text.length > 18 ? `${text.slice(0, 18)}…` : text;
  return short ? `<${name}> «${short}»` : `<${name}>`;
}

function rectOf(el: Element): DOMRect {
  return el.getBoundingClientRect();
}

function hasSize(r: DOMRect): boolean {
  return r.width > 0 && r.height > 0;
}

/** Один селектор — все его совпадения; несколько — по первому совпадению каждого. */
function pickTargets(
  doc: Document,
  selectors: string[]
): { els: Element[]; missing: string | null } {
  if (selectors.length === 1) {
    const els = qsa(doc, selectors[0]);
    return { els, missing: els.length === 0 ? selectors[0] : null };
  }
  const els: Element[] = [];
  for (const sel of selectors) {
    const el = qs(doc, sel);
    if (!el) return { els, missing: sel };
    els.push(el);
  }
  return { els, missing: null };
}

function overlapY(a: DOMRect, b: DOMRect): number {
  return Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
}

function commonParent(els: Element[]): Element | null {
  const first = els[0]?.parentElement ?? null;
  return first && els.every((e) => e.parentElement === first) ? first : null;
}

function nameOf(el: Element | null, fallback: string): string {
  if (!el) return fallback;
  const tag = el.tagName.toLowerCase();
  const cls = Array.from(el.classList)[0];
  return cls ? `${tag}.${cls}` : tag;
}

/** Почему элементы не встали в ряд: объясняем через родителя. */
function explainNotRow(els: Element[], selectorLabel: string): string {
  const parent = commonParent(els);
  const base = `Элементы ${selectorLabel} стоят не в одну строку.`;
  if (parent) {
    const pName = nameOf(parent, "родитель");
    if (isFlexish(parent)) {
      const dir = styleOf(parent).flexDirection;
      if (dir.startsWith("column")) {
        return `${base} У родителя ${pName} направление flex-direction: ${dir}: нужно row.`;
      }
      if (styleOf(parent).flexWrap !== "nowrap") {
        return `${base} Им не хватает места в строке. Проверь ширину и gap у ${pName}.`;
      }
      return base;
    }
    const grand = parent.parentElement;
    if (grand && isFlexish(grand)) {
      return `${base} Их родитель ${pName} (display: ${displayOf(parent)}), а flex стоит у ${nameOf(grand, "")}. Flex действует только на прямых детей, а здесь элементы внуки.`;
    }
    if (els.some((e) => isFlexish(e))) {
      return `${base} У родителя ${pName} display: ${displayOf(parent)}, поэтому он не выстраивает детей в строку. display: flex у самих элементов раскладывает только их содержимое. Задай display: flex родителю.`;
    }
    return `${base} У родителя ${pName} display: ${displayOf(parent)}. Задай ему display: flex.`;
  }
  return `${base} Проверь, что у элементов один общий родитель.`;
}

function runOne(doc: Document, check: Check): string | null {
  switch (check.type) {
    case "child": {
      const parent = qs(doc, check.parent);
      if (!parent) {
        return `Не найден элемент ${check.parent}. Возможно, ты удалил его вместе с тегом.`;
      }
      const children = qsa(doc, check.child);
      if (children.length === 0) {
        return `Не найден элемент ${check.child}.`;
      }
      const targets = check.all ? children : [children[0]];
      for (const el of targets) {
        if (el.parentElement === parent) continue;
        if (parent.contains(el)) {
          const chain: string[] = [];
          for (
            let node = el.parentElement;
            node && node !== parent;
            node = node.parentElement
          ) {
            chain.push(nameOf(node, "элемент"));
          }
          return `${describe(el)} не прямой ребёнок ${check.parent}: между ними ${chain.join(" → ")}. Это внук, а не ребёнок.`;
        }
        const after =
          parent.compareDocumentPosition(el) &
          Node.DOCUMENT_POSITION_FOLLOWING;
        return after
          ? `${describe(el)} находится вне ${check.parent}: он стоит после его закрывающего тега.`
          : `${describe(el)} находится вне ${check.parent}.`;
      }
      return null;
    }

    case "childrenCount": {
      const parent = qs(doc, check.parent);
      if (!parent) return `Не найден элемент ${check.parent}.`;
      const direct = Array.from(parent.children).filter((c) =>
        c.matches(check.selector)
      ).length;
      return direct === check.count
        ? null
        : `Внутри ${check.parent} должно быть ${check.count} × ${check.selector} (прямых детей), сейчас ${direct}.`;
    }

    case "order": {
      const parent = qs(doc, check.parent);
      if (!parent) return `Не найден элемент ${check.parent}.`;
      const kids = Array.from(parent.children);
      const idx = check.selectors.map((sel) =>
        kids.findIndex((k) => k.matches(sel))
      );
      const missingAt = idx.findIndex((i) => i < 0);
      if (missingAt >= 0) {
        return `Среди прямых детей ${check.parent} нет ${check.selectors[missingAt]}.`;
      }
      for (let i = 1; i < idx.length; i += 1) {
        if (idx[i] < idx[i - 1]) {
          return `Порядок неверный: ${check.selectors[i]} должен идти после ${check.selectors[i - 1]}, а сейчас стоит раньше.`;
        }
      }
      return null;
    }

    case "sameRow": {
      const { els, missing } = pickTargets(doc, check.selectors);
      if (missing) return `Не найден элемент ${missing}.`;
      if (els.length < 2) return null;
      const rects = els.map(rectOf);
      if (!rects.every(hasSize)) return "Часть элементов не видна на сцене.";
      const label = check.selectors.join(", ");
      for (let i = 1; i < rects.length; i += 1) {
        const need = Math.min(rects[0].height, rects[i].height) * 0.5;
        if (overlapY(rects[0], rects[i]) < need) {
          return explainNotRow(els, label);
        }
      }
      return null;
    }

    case "stacked": {
      const { els, missing } = pickTargets(doc, check.selectors);
      if (missing) return `Не найден элемент ${missing}.`;
      const rects = els.map(rectOf);
      for (let i = 1; i < rects.length; i += 1) {
        if (rects[i].top < rects[i - 1].bottom - 1) {
          const parent = commonParent(els);
          if (parent && isFlexish(parent)) {
            const dir = styleOf(parent).flexDirection;
            if (dir.startsWith("row")) {
              return `${check.selectors[i - 1]} и ${check.selectors[i]} стоят в строку: у ${nameOf(parent, "родителя")} display: flex с направлением row. Нужно, чтобы они стояли друг под другом: flex-direction: column.`;
            }
          }
          return `${check.selectors[i]} должен стоять под ${check.selectors[i - 1]}, а сейчас они рядом.`;
        }
      }
      return null;
    }

    case "leftToRight": {
      const { els, missing } = pickTargets(doc, check.selectors);
      if (missing) return `Не найден элемент ${missing}.`;
      const rects = els.map(rectOf);
      for (let i = 1; i < rects.length; i += 1) {
        if (rects[i].left < rects[i - 1].left + 1) {
          return `${check.selectors[i]} должен стоять правее ${check.selectors[i - 1]}.`;
        }
      }
      return null;
    }

    case "gapAtLeast": {
      const els = qsa(doc, check.selector);
      if (els.length < 2) return `Нужно минимум два элемента ${check.selector}.`;
      const vertical = check.axis === "y";
      const rects = els
        .map(rectOf)
        .sort((a, b) => (vertical ? a.top - b.top : a.left - b.left));
      // Если элементы стоят не на одной линии, отступ проверять рано: это сделают sameRow / stacked
      const sameLine = vertical
        ? Math.min(rects[0].right, rects[rects.length - 1].right) -
            Math.max(rects[0].left, rects[rects.length - 1].left) >
          0
        : overlapY(rects[0], rects[rects.length - 1]) > 0;
      if (!sameLine) return null;
      let smallest = Infinity;
      for (let i = 1; i < rects.length; i += 1) {
        smallest = Math.min(
          smallest,
          vertical
            ? rects[i].top - rects[i - 1].bottom
            : rects[i].left - rects[i - 1].right
        );
      }
      return smallest + 0.5 >= check.px
        ? null
        : `Между элементами ${check.selector} отступ ${Math.max(0, Math.round(smallest))}px, а нужно не меньше ${check.px}px. Отступ между детьми задаёт gap у их родителя.`;
    }

    case "parentMatches": {
      const els = qsa(doc, check.selector);
      if (els.length === 0) return `Не найден элемент ${check.selector}.`;
      for (const el of els) {
        const parent = el.parentElement;
        if (!parent?.matches(check.parent)) {
          return `${describe(el)} лежит прямо в ${nameOf(parent, "корне страницы")}, а должен лежать в ${check.parent}.`;
        }
      }
      return null;
    }

    case "centered": {
      const el = qs(doc, check.selector);
      const box = qs(doc, check.within);
      if (!el) return `Не найден элемент ${check.selector}.`;
      if (!box) return `Не найден элемент ${check.within}.`;
      const r = rectOf(el);
      const b = rectOf(box);
      const tol = check.tolerance ?? 3;
      const dx = r.left + r.width / 2 - (b.left + b.width / 2);
      const dy = r.top + r.height / 2 - (b.top + b.height / 2);
      if (Math.abs(dx) <= tol && Math.abs(dy) <= tol) return null;
      const parts: string[] = [];
      if (Math.abs(dx) > tol) parts.push(`по горизонтали на ${Math.round(Math.abs(dx))}px`);
      if (Math.abs(dy) > tol) parts.push(`по вертикали на ${Math.round(Math.abs(dy))}px`);
      return `${check.selector} смещён от центра ${check.within} ${parts.join(" и ")}. У flex по главной оси работает justify-content, по поперечной align-items.`;
    }

    case "fitsWithin": {
      const els = qsa(doc, check.selector);
      const box = qs(doc, check.within);
      if (els.length === 0) return `Не найден элемент ${check.selector}.`;
      if (!box) return `Не найден элемент ${check.within}.`;
      const b = rectOf(box);
      const out = els.filter((e) => {
        const r = rectOf(e);
        return r.right > b.right + 0.5 || r.left < b.left - 0.5;
      });
      return out.length === 0
        ? null
        : `${out.length} из ${els.length} элементов ${check.selector} выходят за край ${check.within}. Не влезающие должны переноситься на следующую строку.`;
    }

    case "widthRatio": {
      const el = qs(doc, check.selector);
      const box = qs(doc, check.within);
      if (!el) return `Не найден элемент ${check.selector}.`;
      if (!box) return `Не найден элемент ${check.within}.`;
      const ratio = rectOf(el).width / Math.max(1, rectOf(box).width);
      return ratio + 0.01 >= check.min
        ? null
        : `${check.selector} занимает ${Math.round(ratio * 100)}% ширины ${check.within}, а нужно хотя бы ${Math.round(check.min * 100)}%. Пусть он забирает свободное место: flex: 1 (или flex-grow: 1).`;
    }

    case "equalWidth": {
      const els = qsa(doc, check.selector);
      if (els.length < 2) return `Нужно минимум два элемента ${check.selector}.`;
      const widths = els.map((e) => rectOf(e).width);
      const spread = Math.max(...widths) - Math.min(...widths);
      return spread <= (check.tolerance ?? 2)
        ? null
        : `Ширина ${check.selector} разная: от ${Math.round(Math.min(...widths))}px до ${Math.round(Math.max(...widths))}px, она зависит от содержимого. Раздели место поровну: flex: 1.`;
    }

    case "rowsAtLeast": {
      const els = qsa(doc, check.selector);
      if (els.length === 0) return `Не найден элемент ${check.selector}.`;
      const tops: number[] = [];
      for (const r of els.map(rectOf)) {
        if (!tops.some((t) => Math.abs(t - r.top) < r.height / 2)) tops.push(r.top);
      }
      return tops.length >= check.min
        ? null
        : `Все ${check.selector} стоят в одной строке (рядов: ${tops.length}), а нужно не меньше ${check.min}. Не влезающие должны переноситься вниз: flex-wrap: wrap.`;
    }

    case "alignCenterY": {
      const { els, missing } = pickTargets(doc, check.selectors);
      if (missing) return `Не найден элемент ${missing}.`;
      const tol = check.tolerance ?? 3;
      const centers = els.map((e) => {
        const r = rectOf(e);
        return r.top + r.height / 2;
      });
      const spread = Math.max(...centers) - Math.min(...centers);
      return spread <= tol
        ? null
        : `Элементы ${check.selectors.join(", ")} стоят на разной высоте (разница ${Math.round(spread)}px). Выровняй их по центру: align-items: center у общего родителя.`;
    }

    case "atEdge": {
      const el = qs(doc, check.selector);
      const box = qs(doc, check.within);
      if (!el) return `Не найден элемент ${check.selector}.`;
      if (!box) return `Не найден элемент ${check.within}.`;
      const r = rectOf(el);
      const b = rectOf(box);
      const cs = styleOf(box);
      const edgeGap =
        check.edge === "right"
          ? b.right -
            r.right -
            (parseFloat(cs.paddingRight) || 0) -
            (parseFloat(cs.borderRightWidth) || 0)
          : r.left -
            b.left -
            (parseFloat(cs.paddingLeft) || 0) -
            (parseFloat(cs.borderLeftWidth) || 0);
      return edgeGap <= check.px
        ? null
        : `${check.selector} не прижат к ${check.edge === "right" ? "правому" : "левому"} краю ${check.within}: до края ${Math.round(edgeGap)}px. Раздвинь детей по краям: justify-content: space-between или margin-left: auto.`;
    }

    case "paddingAtLeast": {
      const els = qsa(doc, check.selector);
      if (els.length === 0) return `Не найден элемент ${check.selector}.`;
      for (const el of els) {
        const cs = styleOf(el);
        const pads = [
          parseFloat(cs.paddingTop) || 0,
          parseFloat(cs.paddingRight) || 0,
          parseFloat(cs.paddingBottom) || 0,
          parseFloat(cs.paddingLeft) || 0,
        ];
        const minPad = Math.min(...pads);
        if (minPad < check.px) {
          return `У ${check.selector} слишком маленький внутренний отступ (padding: ${Math.round(minPad)}px, нужно не меньше ${check.px}px). Добавь padding: ${check.px}px (или больше).`;
        }
      }
      return null;
    }

    case "borderAtLeast": {
      const els = qsa(doc, check.selector);
      if (els.length === 0) return `Не найден элемент ${check.selector}.`;
      for (const el of els) {
        const cs = styleOf(el);
        const w = Math.min(
          parseFloat(cs.borderTopWidth) || 0,
          parseFloat(cs.borderRightWidth) || 0,
          parseFloat(cs.borderBottomWidth) || 0,
          parseFloat(cs.borderLeftWidth) || 0
        );
        const hasStyle = cs.borderTopStyle !== "none" && cs.borderTopStyle !== "hidden";
        if (!hasStyle || w < check.px) {
          return `У ${check.selector} не видно рамки (нужен border не тоньше ${check.px}px, например: border: ${check.px}px solid #4f46e5).`;
        }
      }
      return null;
    }

    case "boxSizing": {
      const els = qsa(doc, check.selector);
      if (els.length === 0) return `Не найден элемент ${check.selector}.`;
      for (const el of els) {
        const current = styleOf(el).boxSizing;
        if (current !== check.value) {
          return `У ${check.selector} сейчас box-sizing: ${current || "content-box"}, а нужен box-sizing: ${check.value}, чтобы padding и border не раздували ширину.`;
        }
      }
      return null;
    }
  }
}

export function runChecks(doc: Document, checks: Check[]): CheckResult {
  const failures: string[] = [];
  for (const check of checks) {
    const message = runOne(doc, check);
    if (message && !failures.includes(message)) failures.push(message);
  }
  return failures.length === 0 ? { ok: true } : { ok: false, failures };
}
