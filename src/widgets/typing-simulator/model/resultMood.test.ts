import { describe, expect, it } from "vitest";
import { resultMood } from "./resultMood";

const base = { isNewRecord: false, accuracy: 92, consistency: 60, chars: 80 };

describe("resultMood", () => {
  it("радуется рекорду и почти безошибочной печати", () => {
    expect(resultMood({ ...base, isNewRecord: true })).toContain("рекорд");
    expect(resultMood({ ...base, accuracy: 99 })).toContain("без ошибок");
  });
  it("мягко советует сбавить темп при низкой точности", () => {
    expect(resultMood({ ...base, accuracy: 70 })).toContain("медленнее");
  });
  it("без напечатанного не хвалит", () => {
    expect(resultMood({ ...base, chars: 0 })).toContain("Начни печатать");
  });
});
