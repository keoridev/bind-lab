import { describe, expect, it } from "vitest";
import { WAKE_REPLIES, wakeProgressState, wakeReply } from "./wakeReplies";

describe("wakeReply", () => {
  it("сначала главная фраза, потом ответы по кругу, на каждый десятый раз — особый", () => {
    expect(WAKE_REPLIES.length).toBeGreaterThanOrEqual(80);
    expect(wakeReply(0)).toBe("Разработчик сделает… если ему не лень.");
    expect(wakeReply(1)).toBe(WAKE_REPLIES[0]);
    expect(wakeReply(WAKE_REPLIES.length + 1)).toBe(WAKE_REPLIES[0]);
    expect(wakeReply(10)).toContain("10 раз");
    expect(wakeReply(20)).toContain("20 раз");
    expect(wakeReply(10)).not.toBe(wakeReply(20));
  });

  it("полоска 99% смешно реагирует по мере роста кликов", () => {
    expect(wakeProgressState(0).percentLabel).toBe("99%");
    expect(wakeProgressState(15).percentLabel).toBe("97%");
    expect(wakeProgressState(50).percentLabel).toBe("99.(9)%");
  });
});
