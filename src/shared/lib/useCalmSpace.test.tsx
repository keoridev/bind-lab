import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useCalmSpace } from "./useCalmSpace";

function Probe({ finished }: { finished: boolean }) {
  useCalmSpace(finished);
  return <button type="button">Ещё раз</button>;
}
const press = (key: string, at: Element = document.body) => {
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  at.dispatchEvent(e);
  return e.defaultPrevented;
};

beforeEach(() => {
  vi.useFakeTimers();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => vi.useRealTimers());

it("Пробел сразу после конца игры не листает страницу, а кнопки работают", () => {
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  act(() => root.render(<Probe finished={false} />));
  expect(press(" ")).toBe(false);
  act(() => root.render(<Probe finished />));
  expect(press(" ")).toBe(true);
  expect(press("a")).toBe(false);
  const button = box.querySelector("button")!;
  button.focus();
  expect(press(" ", button)).toBe(false);
  button.blur();
  vi.advanceTimersByTime(2100);
  expect(press(" ")).toBe(false);
  act(() => root.unmount());
  box.remove();
});
