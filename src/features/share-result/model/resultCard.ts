import type { ResultReport } from "@/entities/session";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

const FONT = '"Inter Variable", Inter, system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

/** Рисует карточку результата 1200×630 (тёмная, не зависит от темы сайта). */
export function drawResultCard(
  canvas: HTMLCanvasElement,
  report: ResultReport,
  { name, group }: { name: string; group: string | null }
): void {
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bg.addColorStop(0, "#14162b");
  bg.addColorStop(1, "#0b0c18");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const pad = 56;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = "#8b8ff5";
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText("BindLab", pad, 78);

  const title = name.trim() || "Ученик";
  ctx.fillStyle = "#f4f4fb";
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText(fit(ctx, title, CARD_WIDTH - pad * 2 - 220), pad, 150);

  if (group) {
    ctx.font = `600 24px ${MONO}`;
    const label = `ГРУППА ${group}`;
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = "rgba(139,143,245,0.18)";
    roundRect(ctx, CARD_WIDTH - pad - w, 48, w, 44, 10);
    ctx.fill();
    ctx.fillStyle = "#c4c6ff";
    ctx.fillText(label, CARD_WIDTH - pad - w + 18, 79);
  }

  const stats: [string, string, string][] = [
    ["Пройдено", `${report.done}/${report.total}`, "#f4f4fb"],
    ["Скорость", `${report.cpm} Зн/мин`, "#8b8ff5"],
    ["Точность", `${report.accuracy}%`, "#4ade80"],
  ];
  const gap = 20;
  const cardW = (CARD_WIDTH - pad * 2 - gap * 2) / 3;
  stats.forEach(([label, value, color], i) => {
    const x = pad + i * (cardW + gap);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    roundRect(ctx, x, 190, cardW, 130, 18);
    ctx.fill();
    ctx.fillStyle = "#9a9cb8";
    ctx.font = `500 22px ${FONT}`;
    ctx.fillText(label, x + 24, 232);
    ctx.fillStyle = color;
    ctx.font = `700 46px ${MONO}`;
    ctx.fillText(fit(ctx, value, cardW - 48), x + 24, 296);
  });

  // Прогресс по модулям
  const barsTop = 360;
  const colW = (CARD_WIDTH - pad * 2 - gap * 2) / 3;
  report.modules.forEach((m, i) => {
    const x = pad + (i % 3) * (colW + gap);
    const y = barsTop + Math.floor(i / 3) * 62;
    ctx.fillStyle = "#c9cbe6";
    ctx.font = `500 20px ${FONT}`;
    ctx.fillText(m.title, x, y);
    ctx.textAlign = "right";
    ctx.font = `600 20px ${MONO}`;
    ctx.fillText(`${m.done}/${m.total}`, x + colW, y);
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    roundRect(ctx, x, y + 12, colW, 10, 5);
    ctx.fill();
    if (m.done > 0) {
      ctx.fillStyle = m.done >= m.total ? "#4ade80" : "#8b8ff5";
      roundRect(ctx, x, y + 12, Math.max(10, (colW * m.done) / m.total), 10, 5);
      ctx.fill();
    }
  });

  // Проблемные комбинации
  ctx.fillStyle = "#9a9cb8";
  ctx.font = `500 22px ${FONT}`;
  const mistakesLabel = report.topMistakes.length
    ? "Западают:"
    : "Ошибок нет — всё чисто";
  ctx.fillText(mistakesLabel, pad, 548);
  let x = pad + ctx.measureText(mistakesLabel).width + 18;
  ctx.font = `600 24px ${MONO}`;
  for (const m of report.topMistakes) {
    const label = `${m.combo} ×${m.count}`;
    const w = ctx.measureText(label).width + 32;
    if (x + w > CARD_WIDTH - pad) break;
    ctx.fillStyle = "rgba(248,113,113,0.16)";
    roundRect(ctx, x, 522, w, 38, 10);
    ctx.fill();
    ctx.fillStyle = "#fca5a5";
    ctx.fillText(label, x + 16, 548);
    x += w + 12;
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
