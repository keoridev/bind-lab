import { describe, expect, it } from "vitest";
import {
  BACKGROUND_TAB_ID,
  buildInitialState,
  isBrowserLevelSolved,
  reservedComboFor,
  type BrowserSnapshot,
} from "./browserModel";

function snapshot(levelId: string, over: Partial<BrowserSnapshot> = {}): BrowserSnapshot {
  const init = buildInitialState(levelId);
  return {
    tabs: init.tabs,
    activeTabId: init.active,
    bookmarks: [],
    findOpen: false,
    findQuery: "",
    reloadCount: 0,
    historyOpen: false,
    incognitoOpen: false,
    zoom: levelId === "br12" ? 150 : 100,
    zoomReset: false,
    ...over,
  };
}

describe("browserModel", () => {
  it("ни один уровень не засчитан в начальном состоянии", () => {
    for (let i = 1; i <= 13; i++) {
      expect(isBrowserLevelSolved(`br${i}`, snapshot(`br${i}`))).toBe(false);
    }
  });

  it("поиск по странице понимает забытую раскладку", () => {
    expect(isBrowserLevelSolved("br3", snapshot("br3", { findOpen: true, findQuery: "ФЗШ" }))).toBe(true);
  });

  it("Ctrl + клик засчитывается, только если статья осталась активной", () => {
    const base = snapshot("br13");
    const tabs = [...base.tabs, { ...base.tabs[0], id: BACKGROUND_TAB_ID }];
    expect(isBrowserLevelSolved("br13", { ...base, tabs })).toBe(true);
    expect(isBrowserLevelSolved("br13", { ...base, tabs, activeTabId: BACKGROUND_TAB_ID })).toBe(false);
  });

  it("сброс масштаба засчитывается только через Ctrl + 0", () => {
    expect(isBrowserLevelSolved("br12", snapshot("br12", { zoom: 100 }))).toBe(false);
    expect(isBrowserLevelSolved("br12", snapshot("br12", { zoom: 100, zoomReset: true }))).toBe(true);
  });

  it("знает сочетания, которые браузер забирает себе", () => {
    expect(reservedComboFor([{ id: "ctrl" }, { id: "KeyT" }])).toEqual({ combo: "Ctrl + T", alternative: "Alt + T" });
    expect(reservedComboFor([{ id: "ctrl" }, { id: "Tab" }])?.alternative).toBe("Alt + →");
    expect(reservedComboFor([{ id: "ctrl" }, { id: "KeyL" }])).toBeNull();
    expect(reservedComboFor([{ id: "ctrl" }, { id: "KeyR" }, { id: "sep", isText: true }, { id: "F5" }])).toBeNull();
  });
});
