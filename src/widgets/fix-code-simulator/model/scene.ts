import type { CodeState } from "./types";

/**
 * Живая сцена: изолированный iframe. `sandbox="allow-same-origin"` без `allow-scripts`
 * не даёт выполняться ни одному скрипту (в том числе `onclick` и `<script>` из кода ученика),
 * а CSP дополнительно запрещает любые внешние загрузки. Родитель может читать DOM сцены
 * для проверки, потому что документ того же origin.
 */
export const SCENE_SANDBOX = "allow-same-origin";

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0}
body{padding:16px;background:#ffffff;color:#18181b;font:14px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}
`;

/** Начальный документ: меняется только содержимое тегов с id, сам iframe не перезагружается. */
export const SCENE_SRCDOC = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<style id="base">${BASE_CSS}</style>
<style id="user"></style>
<style id="boxes"></style>
</head><body></body></html>`;

export const BOX_COLORS = {
  parent: "#2563eb",
  child: "#15803d",
  grandchild: "#6b7280",
} as const;

/** CSS подсветки: родитель — сплошная синяя рамка, прямые дети — зелёный пунктир, внуки — серые точки. */
export function boxesCss(focus: string): string {
  return `
${focus}{outline:2px solid ${BOX_COLORS.parent} !important;outline-offset:3px}
${focus} > *{outline:2px dashed ${BOX_COLORS.child} !important;outline-offset:-2px}
${focus} > * > *{outline:1px dotted ${BOX_COLORS.grandchild} !important;outline-offset:-1px}
`;
}

export interface SceneInput extends CodeState {
  showBoxes: boolean;
  focus: string;
}

/** Записывает код ученика в уже загруженную сцену. Возвращает false, если документа нет. */
export function syncScene(doc: Document | null, input: SceneInput): boolean {
  if (!doc?.body) return false;
  const user = doc.getElementById("user");
  const boxes = doc.getElementById("boxes");
  if (!user || !boxes) return false;
  if (user.textContent !== input.css) user.textContent = input.css;
  const boxesText = input.showBoxes ? boxesCss(input.focus) : "";
  if (boxes.textContent !== boxesText) boxes.textContent = boxesText;
  if (doc.body.dataset.src !== input.html) {
    doc.body.innerHTML = input.html;
    doc.body.dataset.src = input.html;
  }
  return true;
}
