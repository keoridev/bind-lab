import type { ResultReport } from "@/entities/session";

export interface ShareOptions {
  name: string;
  group: string | null;
  link: string;
}

/** Текст для чата: влезает в одно сообщение Telegram, без разметки. */
export function formatReportText(
  report: ResultReport,
  { name, group, link }: ShareOptions
): string {
  const who = [name.trim() || "Ученик", group ? `группа ${group}` : null]
    .filter(Boolean)
    .join(" · ");
  const lines = [
    `🏆 BindLab — ${who}`,
    `📚 Пройдено: ${report.done}/${report.total} уровней`,
    `⌨️ Скорость: ${report.cpm} Зн/мин · 🎯 Точность: ${report.accuracy}%`,
    report.modules.map((m) => `${m.title} ${m.done}/${m.total}`).join(" · "),
    report.topMistakes.length
      ? `⚠️ Западают: ${report.topMistakes
          .map((m) => `${m.combo} ×${m.count}`)
          .join(", ")}`
      : "✅ Ошибок нет",
    link,
  ];
  return lines.join("\n");
}
