import { describe, expect, it } from "vitest";
import { SNIPPETS } from "./snippets";
import {
  backspace,
  computeResult,
  INITIAL_TYPING_STATE,
  typeKey,
  type TypingState,
} from "./typingEngine";

function typeAll(text: string, input: string): TypingState {
  let s = INITIAL_TYPING_STATE;
  let t = 0;
  for (const ch of input) s = typeKey(text, s, ch, (t += 100));
  return s;
}

describe("typingEngine", () => {
  const text = "a\n  b";

  it("неверный символ — ошибка, позиция не двигается", () => {
    const s = typeAll(text, "x");
    expect(s.pos).toBe(0);
    expect(s.errors).toBe(1);
    expect(s.wrong).toBe(true);
  });

  it("отступ после Enter пропускается сам", () => {
    const s = typeAll(text, "a\n");
    expect(s.pos).toBe(4);
    const done = typeKey(text, s, "b", 999);
    expect(done.finishedAt).toBe(999);
  });

  it("Backspace возвращает автоотступ вместе с Enter", () => {
    const s = typeAll(text, "a\n");
    expect(backspace(text, s).pos).toBe(1);
  });

  it("Backspace сначала снимает флаг ошибки", () => {
    const s = backspace(text, typeAll(text, "ax"));
    expect(s.pos).toBe(1);
    expect(s.wrong).toBe(false);
  });

  it("считает точность и скорость", () => {
    const s = typeAll("ab", "xab");
    const r = computeResult(s, 10_000);
    expect(r?.accuracy).toBe(67);
    expect(r?.cpm).toBeGreaterThan(0);
  });

  it("все сниппеты проходятся за свой текст и содержат только ASCII", () => {
    for (const list of Object.values(SNIPPETS)) {
      for (const sn of list) {
        expect(/^[\x20-\x7e\n]+$/.test(sn.code)).toBe(true);
        // отступы после Enter ставятся автоматически — их не печатаем
        const s = typeAll(sn.code, sn.code.replace(/\n +/g, "\n"));
        expect(s.finishedAt).not.toBeNull();
        expect(s.errors).toBe(0);
      }
    }
  });
});
