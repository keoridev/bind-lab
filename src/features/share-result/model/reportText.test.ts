import { describe, expect, it } from "vitest";
import { buildResultReport } from "@/entities/session";
import { formatReportText } from "./reportText";

const typing0 = { totalChars: 0, totalErrors: 0, totalTimeMs: 0, bestCpm: 0 };

describe("formatReportText", () => {
  it("содержит имя, группу, прогресс и проблемные комбинации", () => {
    const report = buildResultReport({
      completedLevelIds: [],
      mistakesMap: {
        x: { combo: "Ctrl + Z", title: "Отмена", count: 3 },
        y: { combo: "Win + D", title: "Рабочий стол", count: 1 },
        z: { combo: "Alt + Tab", title: "Окна", count: 2 },
      },
      typingStats: typing0,
    });
    const text = formatReportText(report, {
      name: "Аня",
      group: "FE-24",
      link: "https://x.test/?group=FE-24",
    });
    expect(text).toContain("Аня · группа FE-24");
    expect(text).toContain(`0/${report.total}`);
    expect(text).toContain("Ctrl + Z ×3, Alt + Tab ×2");
    expect(text).not.toContain("Win + D");
    expect(text.endsWith("https://x.test/?group=FE-24")).toBe(true);
  });

  it("без ошибок и имени", () => {
    const report = buildResultReport({
      completedLevelIds: [],
      mistakesMap: {},
      typingStats: typing0,
    });
    const text = formatReportText(report, { name: " ", group: null, link: "l" });
    expect(text).toContain("Ученик");
    expect(text).toContain("Ошибок нет");
  });
});
