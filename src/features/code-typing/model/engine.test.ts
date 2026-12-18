import { describe, expect, it } from "vitest";
import {
  backspace,
  computeMetrics,
  describeKey,
  initialState,
  layoutHint,
  lineProgress,
  typeKey,
  type TypingState,
} from "./engine";

function run(text: string, input: string, step = 100): TypingState {
  let s = initialState(text);
  let t = 1000;
  for (const ch of input) s = typeKey(text, s, ch, (t += step));
  return s;
}
/** Отступы после Enter ставятся сами — в тестовом вводе их не печатаем. */
const strip = (code: string) => code.replace(/\n +/g, "\n");

describe("engine", () => {
  const text = "a\n  b";

  it("неверный символ — ошибка, позиция стоит, запоминаем что нажали", () => {
    const s = run(text, "x");
    expect(s.pos).toBe(0);
    expect(s.errors).toBe(1);
    expect(s.wrong).toBe("x");
  });

  it("отступ после Enter пропускается сам, конец — finished", () => {
    const s = run(text, "a\n");
    expect(s.pos).toBe(4);
    expect(typeKey(text, s, "b", 9999).finished).toBe(true);
  });

  it("отступ первой строки пропускается при старте", () => {
    expect(initialState("  x").pos).toBe(2);
  });

  it("Backspace возвращает автоотступ вместе с Enter, но не лезет в отступ первой строки", () => {
    expect(backspace(text, run(text, "a\n")).pos).toBe(1);
    expect(backspace("  x", initialState("  x")).pos).toBe(2);
  });

  it("Backspace сначала снимает ошибку", () => {
    const s = backspace(text, run(text, "ax"));
    expect(s.pos).toBe(1);
    expect(s.wrong).toBeNull();
  });

  it("пары и символы =>, {}, [], (), `, ;, :, ::, &&, || набираются как есть", () => {
    const sym = "a => { b[0] && c() || `d`; e::f }";
    const s = run(sym, sym);
    expect(s.finished).toBe(true);
    expect(s.errors).toBe(0);
  });

  it("скорость не показывается на микро-вводе, а точность — всегда", () => {
    const s = run("ab", "xab", 50);
    const m = computeMetrics(s);
    expect(m.cpm).toBeNull();
    expect(m.accuracy).toBe(67);
  });

  it("скорость появляется после порога символов и времени", () => {
    const long = "abcdefghijklmnopqrstuvwxyz";
    const m = computeMetrics(run(long, long, 200));
    expect(m.cpm).not.toBeNull();
    expect(m.cpm!).toBeGreaterThan(0);
    expect(m.cpm!).toBeLessThan(400);
  });

  it("долгие паузы не раздувают время", () => {
    const s = run("abcd", "ab", 60_000);
    expect(s.activeMs).toBeLessThanOrEqual(3000);
  });

  it("прогресс по строкам и подсказки", () => {
    expect(lineProgress("a\nb\nc", 2)).toEqual({ line: 2, total: 3 });
    expect(describeKey("\n")).toBe("Enter");
    expect(layoutHint("ф", "a")).toMatch(/русская/);
    expect(layoutHint("A", "a")).toMatch(/Caps/);
    expect(layoutHint("x", "y")).toBeNull();
  });

  it("strip-хелпер для эталонов с отступами", () => {
    expect(strip("a\n  b")).toBe("a\nb");
  });
});
