import { describe, expect, it } from "vitest";
import {
  buildLaunchLink,
  parseLaunchParams,
  sanitizeGroupCode,
  sanitizeStudentName,
} from "./launchParams";

describe("parseLaunchParams", () => {
  it("разбирает группу, модуль и экзамен", () => {
    expect(parseLaunchParams("?group=FE-24&module=windows&exam=1")).toEqual({
      group: "FE-24",
      module: "windows",
      exam: true,
    });
  });

  it("игнорирует неизвестный модуль и мусорный код группы", () => {
    expect(parseLaunchParams("?group=<script>&module=hack")).toEqual({
      group: null,
      module: null,
      exam: false,
    });
  });

  it("пустая строка даёт значения по умолчанию", () => {
    expect(parseLaunchParams("")).toEqual({ group: null, module: null, exam: false });
  });
});

describe("sanitize", () => {
  it("код группы", () => {
    expect(sanitizeGroupCode(" FE-24 ")).toBe("FE-24");
    expect(sanitizeGroupCode("a b")).toBeNull();
    expect(sanitizeGroupCode("x".repeat(33))).toBeNull();
  });

  it("имя ученика", () => {
    expect(sanitizeStudentName("  Аня \n  Петрова ")).toBe("Аня Петрова");
    expect(sanitizeStudentName("я".repeat(80))).toHaveLength(40);
  });
});

describe("buildLaunchLink", () => {
  it("собирает ссылку и парсится обратно", () => {
    const link = buildLaunchLink("https://x.test", {
      group: "FE-24",
      module: "windows",
      exam: true,
    });
    expect(link).toBe("https://x.test/?group=FE-24&module=windows&exam=1");
    expect(parseLaunchParams(new URL(link).search).module).toBe("windows");
  });

  it("без модуля и экзамена оставляет только группу", () => {
    expect(buildLaunchLink("https://x.test", { group: "A1" })).toBe(
      "https://x.test/?group=A1"
    );
  });
});
