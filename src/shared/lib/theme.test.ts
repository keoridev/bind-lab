import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyTheme,
  getInitialTheme,
  readStoredTheme,
  THEME_STORAGE_KEY,
} from "./theme";

function mockSystemDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockImplementation((query: string) => ({
      matches: dark && query.includes("dark"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
}

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  vi.unstubAllGlobals();
});

describe("readStoredTheme", () => {
  it("читает сохранённый выбор", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readStoredTheme()).toBe("dark");
  });

  it("игнорирует мусорное значение", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "blue");
    expect(readStoredTheme()).toBeNull();
  });

  it("не падает без доступа к localStorage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(readStoredTheme()).toBeNull();
  });
});

describe("getInitialTheme", () => {
  it("без выбора берёт тему системы", () => {
    mockSystemDark(true);
    expect(getInitialTheme()).toBe("dark");
    mockSystemDark(false);
    expect(getInitialTheme()).toBe("light");
  });

  it("сохранённый выбор важнее системы", () => {
    mockSystemDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(getInitialTheme()).toBe("light");
  });

  it("светлая, если matchMedia недоступен", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(getInitialTheme()).toBe("light");
  });
});

describe("applyTheme", () => {
  it("ставит атрибут на <html> и запоминает выбор", () => {
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("не падает, если сохранить нельзя", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(() => applyTheme("light")).not.toThrow();
    expect(document.documentElement.dataset.theme).toBe("light");
  });
});
