import { beforeEach, describe, expect, it } from "vitest";
import {
  applyKidsMode,
  applyKidsVariant,
  readStoredKidsVariant,
  KIDS_MODE_STORAGE_KEY,
  readStoredKidsMode,
} from "./kidsMode";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.mode;
});

describe("детский режим", () => {
  it("включение ставит data-mode=kids и запоминается", () => {
    applyKidsMode(true);
    expect(document.documentElement.dataset.mode).toBe("kids");
    expect(localStorage.getItem(KIDS_MODE_STORAGE_KEY)).toBe("on");
    expect(readStoredKidsMode()).toBe(true);
  });

  it("выключение снимает атрибут", () => {
    applyKidsMode(true);
    applyKidsMode(false);
    expect(document.documentElement.dataset.mode).toBeUndefined();
    expect(readStoredKidsMode()).toBe(false);
  });

  it("мусор в хранилище считается выключенным режимом", () => {
    localStorage.setItem(KIDS_MODE_STORAGE_KEY, "{oops");
    expect(readStoredKidsMode()).toBe(false);
  });

  it("вариант «Школьник» ставит data-mode=teen и читается обратно", () => {
    applyKidsVariant("teen");
    expect(document.documentElement.dataset.mode).toBe("teen");
    expect(localStorage.getItem(KIDS_MODE_STORAGE_KEY)).toBe("teen");
    expect(readStoredKidsVariant()).toBe("teen");
    applyKidsVariant("kids");
    expect(document.documentElement.dataset.mode).toBe("kids");
    expect(readStoredKidsVariant()).toBe("kids");
    applyKidsVariant("off");
    expect(readStoredKidsVariant()).toBe("off");
  });
});
