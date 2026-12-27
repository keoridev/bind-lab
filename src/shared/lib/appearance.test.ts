import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { PALETTE_STORAGE_KEY, resolvePalette, RETIRED_PALETTES, THEME_PRESETS } from "./appearance";

const html = readFileSync(resolve(__dirname, "../../../index.html"), "utf8");
const boot = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";
const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("bindlab-look", "2");
  delete root.dataset.palette;
});

describe("убранные темы", () => {
  it.each(Object.entries(RETIRED_PALETTES))("%s становится %s и до загрузки, и после", (old, next) => {
    const preset = THEME_PRESETS.find((p) => p.id === next);
    localStorage.setItem(PALETTE_STORAGE_KEY, old);
    localStorage.setItem("bindlab-theme", preset?.mode ?? "");
    new Function(boot)();
    expect(resolvePalette(old)).toBe(next);
    expect(localStorage.getItem(PALETTE_STORAGE_KEY)).toBe(next);
    expect(root.dataset.palette ?? "").toBe(preset?.cssPalette);
    expect(root.dataset.theme).toBe(preset?.mode);
  });

  it("нынешние темы не меняются, а мусор не принимается", () => {
    for (const { id } of THEME_PRESETS) expect(resolvePalette(id)).toBe(id);
    for (const bad of [null, undefined, "", "toString", "constructor"]) expect(resolvePalette(bad)).toBeNull();
  });
});
