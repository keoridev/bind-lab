import { describe, expect, it } from "vitest";
import { searchApps } from "./searchApps";

describe("поиск Windows", () => {
  it("находит программу по началу названия", () => {
    expect(searchApps("кальк")[0]?.id).toBe("calc");
    expect(searchApps("блок")[0]?.id).toBe("search_notepad");
  });
  it("понимает английские названия, даже набранные на русской раскладке", () => {
    expect(searchApps("notepad")[0]?.id).toBe("search_notepad");
    expect(searchApps("тщеузфв")[0]?.id).toBe("search_notepad");
  });
  it("понимает русские названия, набранные на английской раскладке", () => {
    expect(searchApps("rfkmr")[0]?.id).toBe("calc");
  });
  it("окна из поиска не совпадают с окнами других уровней", () => {
    for (const app of searchApps("")) expect(["explorer", "settings", "notepad_app"]).not.toContain(app.id);
  });
  it("пустой запрос — все программы, мусор — ничего", () => {
    expect(searchApps("").length).toBeGreaterThan(3);
    expect(searchApps("zzzz")).toEqual([]);
  });
});
