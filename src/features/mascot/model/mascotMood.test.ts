import { describe, expect, it } from "vitest";
import { resolveMascotState } from "./mascotMood";

describe("resolveMascotState", () => {
  const base = {
    statusKind: "idle" as const,
    combo: 0,
    examMode: false,
    isIdleHint: false,
    hasVirtualMod: false,
    levelId: "np1",
  };

  it("returns idle mood by default", () => {
    const res = resolveMascotState(base);
    expect(res.mood).toBe("idle");
    expect(res.phrase.length).toBeGreaterThan(0);
  });

  it("returns happy mood on success and reflects combo", () => {
    const first = resolveMascotState({
      ...base,
      statusKind: "success",
      combo: 0,
    });
    expect(first.mood).toBe("happy");

    const streak = resolveMascotState({
      ...base,
      statusKind: "success",
      combo: 5,
    });
    expect(streak.mood).toBe("happy");
    expect(streak.phrase).toContain("x5");
  });

  it("returns oops mood on error", () => {
    const res = resolveMascotState({ ...base, statusKind: "error" });
    expect(res.mood).toBe("oops");
  });

  it("returns hint mood when virtual modifier is active or user is idle", () => {
    const mod = resolveMascotState({ ...base, hasVirtualMod: true });
    expect(mod.mood).toBe("hint");

    const idleHint = resolveMascotState({ ...base, isIdleHint: true });
    expect(idleHint.mood).toBe("hint");
  });

  it("never leaks hints in examMode", () => {
    const res = resolveMascotState({
      ...base,
      examMode: true,
      isIdleHint: true,
      hasVirtualMod: true,
    });
    expect(res.mood).toBe("idle");
    expect(res.phrase).toContain("экзамен");
  });
});
