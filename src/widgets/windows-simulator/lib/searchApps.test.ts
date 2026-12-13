import { describe, expect, it } from "vitest";
import { searchApps } from "./searchApps";

describe("поиск Windows", () => {
  it("находит программу по началу названия", () => {
    expect(searchApps("кальк")[0]?.id).toBe("calc");
    expect(searchApps("блок")[0]?.id).toBe("notepad_app");
  });
  it("понимает английские названия, даже набранные на русской раскладке", () => {
    expect(searchApps("notepad")[0]?.id).toBe("notepad_app");
    expect(searchApps("тщеузфв")[0]?.id).toBe("notepad_app");
  });
  it("пустой запрос — все программы, мусор — ничего", () => {
    expect(searchApps("").length).toBeGreaterThan(3);
    expect(searchApps("zzzz")).toEqual([]);
  });
});
