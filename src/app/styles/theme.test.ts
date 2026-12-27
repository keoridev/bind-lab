import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "index.css"), "utf8");

function readBlock(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return {};
  const end = css.indexOf("}", start);
  const body = css.slice(start, end);
  const vars: Record<string, string> = {};
  for (const m of body.matchAll(/--bl-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    vars[m[1]] = m[2];
  }
  return vars;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const themes = {
  light: readBlock(":root"),
  dark: readBlock('[data-theme="dark"]'),
  notebook: readBlock('[data-palette="notebook"]'),
  board: readBlock('[data-palette="board"]'),
  "bw-light": readBlock('[data-palette="bw-light"]'),
  "bw-dark": readBlock('[data-palette="bw-dark"]'),
};

describe.each(Object.entries(themes))("тема %s", (_name, vars) => {
  it("задаёт переменные цветов", () => {
    expect(Object.keys(vars).length).toBeGreaterThan(20);
  });

  it.each([
    ["text-primary", "bg-primary"],
    ["text-primary", "bg-card"],
    ["text-secondary", "bg-primary"],
    ["text-secondary", "bg-card"],
    ["accent-soft", "bg-card"],
    ["success", "bg-card"],
    ["error", "bg-card"],
    ["warning", "bg-card"],
  ])("%s на %s читается (AA ≥ 4.5)", (fg, bg) => {
    expect(vars[fg], fg).toBeDefined();
    expect(vars[bg], bg).toBeDefined();
    expect(contrast(vars[fg], vars[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it("белый текст на кнопке акцента читается (≥ 4.5)", () => {
    expect(contrast("#ffffff", vars.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it("текст на зелёной кнопке «Готово» читается (≥ 4.5)", () => {
    expect(vars["on-success"]).toBeDefined();
    expect(contrast(vars["on-success"], vars.success)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(vars["on-success"], vars["success-strong"])
    ).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["typing", "notepad", "windows", "browser", "mouse", "touchpad", "fixcode"])(
    "иконка модуля %s заметна на фоне (≥ 3)",
    (topic) => {
      const ink = vars[`topic-${topic}-ink`];
      expect(ink, topic).toBeDefined();
      expect(contrast(ink, vars["bg-card"])).toBeGreaterThanOrEqual(3);
      expect(contrast(ink, vars["bg-primary"])).toBeGreaterThanOrEqual(3);
    }
  );
});

it.each(Object.entries(themes))("в теме %s полный набор переменных", (_name, vars) => {
  expect(Object.keys(vars).sort()).toEqual(Object.keys(themes.light).sort());
});
