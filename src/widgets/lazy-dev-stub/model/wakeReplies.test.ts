import { describe, expect, it } from "vitest";
import { WAKE_REPLIES, wakeReply } from "./wakeReplies";

describe("wakeReply", () => {
  it("сначала главная фраза, потом ответы по кругу, на каждый десятый раз — особый", () => {
    expect(wakeReply(0)).toBe("Разработчик сделает… если ему не лень.");
    expect(wakeReply(1)).toBe(WAKE_REPLIES[0]);
    expect(wakeReply(WAKE_REPLIES.length + 1)).toBe(WAKE_REPLIES[0]);
    expect(wakeReply(10)).toContain("10 раз");
  });
});
