import { describe, expect, it } from "vitest";
import { applyZoom, zoomStepForCode } from "./zoom";

describe("масштаб страницы", () => {
  it("распознаёт клавиши масштаба", () => {
    expect(zoomStepForCode("Equal")).toBe(10);
    expect(zoomStepForCode("NumpadSubtract")).toBe(-10);
    expect(zoomStepForCode("Digit0")).toBe(0);
    expect(zoomStepForCode("KeyA")).toBeNull();
  });

  it("Ctrl + 0 — это сброс, а Ctrl + − до 100% — нет", () => {
    expect(applyZoom(150, 0)).toEqual({ zoom: 100, reset: true });
    expect(applyZoom(110, -10)).toEqual({ zoom: 100, reset: false });
  });

  it("масштаб в пределах 50–200%", () => {
    expect(applyZoom(200, 10).zoom).toBe(200);
    expect(applyZoom(50, -10).zoom).toBe(50);
  });
});
