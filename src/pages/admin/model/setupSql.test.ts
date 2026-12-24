import { describe, expect, it } from "vitest";
import { buildSetupSql } from "./setupSql";

const ID = "11111111-2222-3333-4444-555555555555";

describe("SQL для настройки админки", () => {
  it("содержит таблицы, функции и аккаунт учителя в конце", () => {
    const sql = buildSetupSql(ID);
    for (const part of ["public.admins", "public.level_content", "public.race_results", "race_admin_rename", "public.students"]) {
      expect(sql).toContain(part);
    }
    expect(sql.trimEnd().endsWith(`values ('${ID}')\non conflict do nothing;`)).toBe(true);
  });
  it("ничего не удаляет из таблиц при запуске", () => {
    // Тела функций не в счёт: они выполняются только по кнопке в админке
    const topLevel = buildSetupSql(ID).replace(/\$\$[\s\S]*?\$\$/g, "");
    expect(topLevel).not.toMatch(/^\s*(drop table|truncate|delete from)/im);
  });
  it("не вставляет в SQL ничего, кроме id", () => {
    expect(() => buildSetupSql("x'); drop table public.admins;--")).toThrow();
  });
});
