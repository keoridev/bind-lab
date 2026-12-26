// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSessionStore } from "@/entities/session";
import { regionCount } from "../model/coloring";
import data from "../data/coloringPages.json";
import type { ColoringPage } from "../model/coloring";
import { useStickers } from "../model/useStickers";
import { ColoringStudio } from "./ColoringStudio";
import { StickerBook } from "./StickerBook";

const pages = data as ColoringPage[];
const store = useSessionStore;

let root: Root;
let box: HTMLElement;
const show = (node: ReactNode) => act(() => root.render(node));
const click = (el: Element) => act(() => void el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
const key = (el: EventTarget, k: string) => act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true })));
/** Кнопка (или наклейка на листе) по началу подписи. */
const button = (name: string) => {
  const found = [...box.querySelectorAll('button, [role="button"]')].find((b) =>
    (b.getAttribute("aria-label") ?? b.textContent ?? "").trim().startsWith(name),
  );
  if (!found) throw new Error(`нет кнопки «${name}»`);
  return found;
};

function Studio() {
  return <ColoringStudio page={pages[0]} stickers={useStickers()} onClose={() => {}} />;
}

describe("книга и раскраска", () => {
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    box = document.body.appendChild(document.createElement("div"));
    root = createRoot(box);
    store.getState().resetAllProgress();
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query.includes("min-width"), addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(() => {
    act(() => root.unmount());
    box.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("лист переворачивается, и открываются новые страницы", () => {
    vi.useFakeTimers();
    const onPage = vi.fn();
    const book = (page: number, stickerId: string | null = null) => {
      function Book() {
        return <StickerBook stickers={useStickers()} coloring={pages} page={page} stickerId={stickerId} onPage={onPage} onColor={() => {}} />;
      }
      return <Book />;
    };
    show(book(0));
    expect(box.querySelector("h1")?.textContent).toContain("Книга наклеек");
    click(button("Дальше"));
    expect(onPage).toHaveBeenLastCalledWith(2);
    // Адрес ещё не поменялся, но быстрые нажатия не теряются
    key(window, "ArrowRight");
    expect(onPage).toHaveBeenLastCalledWith(4);
    for (let i = 0; i < 3; i++) key(window, "ArrowLeft");
    expect(onPage).toHaveBeenLastCalledWith(0);
    expect(onPage).toHaveBeenCalledTimes(4);
    show(book(0, "secret_goose"));
    act(() => void vi.advanceTimersByTime(2000));
    expect(box.querySelector(".book-leaf")).toBeNull();
    // Загадка видна, а название секрета нет
    expect(box.textContent).toContain("Напиши, кто говорит «га-га-га»");
    expect(box.textContent).not.toContain("Запускаем гуся");
  });

  it("закрашенный целиком рисунок считается готовым, даже если потом стереть", () => {
    show(<Studio />);
    const total = regionCount(pages[0]);
    const regions = box.querySelectorAll(".coloring-paint [data-region]");
    expect(regions).toHaveLength(total);
    regions.forEach((r) => click(r));
    expect(store.getState().artbook.frog.done).toBe(true);
    expect(Object.keys(store.getState().artbook.frog.fills)).toHaveLength(total);
    click(button("Стереть всё"));
    expect(store.getState().artbook.frog).toMatchObject({ fills: {}, done: true });
    click(button("Отменить"));
    expect(Object.keys(store.getState().artbook.frog.fills)).toHaveLength(total);
  });

  it("наклейка клеится, двигается стрелками и убирается, закрытая краска не берётся", () => {
    store.setState({ completedLevelIds: ["typ_space"] });
    show(<Studio />);
    click(button("Золото"));
    expect(button("Золото").getAttribute("aria-pressed")).toBe("false");
    click(button("Наклейки"));
    click(button("Приклеить: Первый шаг"));
    const { x } = store.getState().artbook.frog.stickers[0];
    key(button("Наклейка Первый шаг"), "ArrowRight");
    expect(store.getState().artbook.frog.stickers[0].x).toBe(x + 2);
    click(button("Крупнее"));
    expect(store.getState().artbook.frog.stickers[0].s).toBe(1.2);
    click(button("Убрать"));
    expect(store.getState().artbook.frog.stickers).toEqual([]);
  });
});
