import { describe, expect, it } from "vitest";
import { groupByStudent } from "./model";

const m = (combo: string, count: number) => ({ combo, title: combo, count });

describe("groupByStudent", () => {
  it("объединяет модули ученика и сортирует по прогрессу", () => {
    const rows = groupByStudent([
      { student_name: "Аня", module: "windows", score: 5, accuracy: 80, mistakes_json: [m("Win + D", 2)] },
      { student_name: "Аня", module: "browser", score: 3, accuracy: 100, mistakes_json: [m("Ctrl + T", 4)] },
      { student_name: "Боря", module: "windows", score: 1, accuracy: 100, mistakes_json: [] },
      { student_name: "Боря", module: "unknown", score: 99, accuracy: 0, mistakes_json: [] },
    ]);
    expect(rows.map((r) => r.name)).toEqual(["Аня", "Боря"]);
    expect(rows[0].done).toBe(8);
    expect(rows[0].accuracy).toBe(90);
    expect(rows[0].mistakes[0].combo).toBe("Ctrl + T");
    expect(rows[1].done).toBe(1);
  });
});
