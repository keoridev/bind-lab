import { beforeEach, describe, expect, it, vi } from "vitest";

/** Перезагрузка страницы: модуль заново читает, кто выбран. */
async function reload() {
  vi.resetModules();
  return import("./profile");
}

const KEY = "bindlab-progress-v3";
const progress = (...ids: string[]) => JSON.stringify({ state: { completedLevelIds: ids }, version: 6 });

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("ученики на одном компьютере", () => {
  it("без учеников ключи прежние: старый прогресс на месте", async () => {
    const p = await reload();
    expect(p.activeProfile()).toBeNull();
    expect(p.profileKey(KEY)).toBe(KEY);
    expect(p.shouldAskProfile()).toBe(false);
  });

  it("у каждого свои ключи, а вкладка не меняет ученика без перезагрузки", async () => {
    let p = await reload();
    p.saveProfile({ id: "a", name: "Аня" });
    p.saveProfile({ id: "b", name: "Боря" });
    p.chooseProfile("a");
    expect(p.profileKey(KEY)).toBe(KEY);
    p = await reload();
    expect(p.activeProfile()?.name).toBe("Аня");
    expect(p.profileKey(KEY)).toBe(`${KEY}@a`);
    p.chooseProfile("b");
    expect(p.profileKey(KEY)).toBe(`${KEY}@a`);
    expect((await reload()).profileKey(KEY)).toBe(`${KEY}@b`);
  });

  it("уроки без имени можно забрать себе, но только один раз", async () => {
    localStorage.setItem(KEY, progress("x"));
    const p = await reload();
    expect(p.hasUnnamedProgress()).toBe(true);
    p.saveProfile({ id: "a", name: "Аня" }, true);
    expect(localStorage.getItem(`${KEY}@a`)).toContain("x");
    expect(p.hasUnnamedProgress()).toBe(false);
  });

  it("убирает ученика вместе с данными и не трогает остальных", async () => {
    const p = await reload();
    p.saveProfile({ id: "a", name: "Аня" });
    p.saveProfile({ id: "b", name: "Боря" });
    localStorage.setItem(`${KEY}@a`, progress("x"));
    localStorage.setItem(`${KEY}@b`, progress("y"));
    p.chooseProfile("a");
    p.removeProfile("a");
    expect(p.listProfiles().map((x) => x.id)).toEqual(["b"]);
    expect(localStorage.getItem(`${KEY}@a`)).toBeNull();
    expect(localStorage.getItem(`${KEY}@b`)).toContain("y");
    expect((await reload()).activeProfile()).toBeNull();
  });

  it("спрашивает «кто занимается» один раз за вкладку и только на общем компьютере", async () => {
    const p = await reload();
    p.saveProfile({ id: "a", name: "Аня" });
    expect(p.shouldAskProfile()).toBe(false);
    p.saveProfile({ id: "b", name: "Боря" });
    expect(p.shouldAskProfile()).toBe(true);
    p.chooseProfile("b");
    expect(p.shouldAskProfile()).toBe(false);
  });

  it("испорченная запись не ломает сайт", async () => {
    localStorage.setItem("bindlab-profiles", '{"active":"zz","list":[1,{"id":"a"}]}');
    expect((await reload()).listProfiles()).toEqual([]);
  });
});
