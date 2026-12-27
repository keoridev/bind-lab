import { beforeEach, describe, expect, it, vi } from "vitest";

const cloud = vi.hoisted(() => ({
  profile: null as Record<string, unknown> | null,
  progress: null as Record<string, unknown> | null,
  error: null as { message: string } | null,
  saved: [] as { table: string; row: Record<string, unknown> }[],
}));

vi.mock("@/shared/api", () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: cloud.error ? null : table === "profiles" ? cloud.profile : cloud.progress,
            error: cloud.error,
          }),
        }),
      }),
      upsert: async (row: Record<string, unknown>) => {
        cloud.saved.push({ table, row });
        return { error: null };
      },
    }),
  },
}));

import { applyFont, applyPalette, applyRadius } from "@/shared/lib";
import { pullAndMergeFromCloud } from "./cloudSync";

const savedLook = () => cloud.saved.filter((s) => s.table === "profiles").at(-1)?.row;

beforeEach(() => {
  localStorage.clear();
  for (const key of ["theme", "palette", "radius", "font"]) delete document.documentElement.dataset[key];
  Object.assign(cloud, { profile: null, progress: null, error: null, saved: [] });
});

describe("оформление и аккаунт", () => {
  it("тема, выбранная на этом компьютере, не сбрасывается на старую из аккаунта", async () => {
    cloud.profile = { palette: "mono-light", radius: "md", font: "sans" };
    applyPalette("bw-dark");
    applyRadius("none");
    applyFont("mono");
    await pullAndMergeFromCloud("u1");
    expect(document.documentElement.dataset.palette).toBe("bw-dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("bindlab-palette")).toBe("bw-dark");
    expect(savedLook()).toMatchObject({ palette: "bw-dark", radius: "none", font: "mono" });
  });

  it("после первого входа выбор на компьютере главнее любой темы из аккаунта", async () => {
    cloud.profile = { palette: "board", radius: "sm", font: "mono" };
    await pullAndMergeFromCloud("u1");
    applyPalette("mono-light");
    await pullAndMergeFromCloud("u1");
    expect(document.documentElement.dataset.palette).toBeUndefined();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(savedLook()).toMatchObject({ palette: "mono-light" });
  });

  it("не выбранное оформление не пишется в аккаунт", async () => {
    await pullAndMergeFromCloud("u1");
    expect(savedLook()).toBeDefined();
    expect(savedLook()).not.toHaveProperty("palette");
  });

  it("на новом компьютере тема приходит из аккаунта", async () => {
    cloud.profile = { palette: "board", radius: "sm", font: "mono" };
    await pullAndMergeFromCloud("u1");
    expect(document.documentElement.dataset.palette).toBe("board");
    expect(savedLook()).toMatchObject({ palette: "board", radius: "sm", font: "mono" });
  });

  it("убранная тема из аккаунта заменяется похожей", async () => {
    cloud.profile = { palette: "terminal", radius: "md", font: "sans" };
    await pullAndMergeFromCloud("u1");
    expect(document.documentElement.dataset.palette).toBe("board");
    expect(savedLook()).toMatchObject({ palette: "board" });
  });

  it("незнакомая тема из аккаунта ничего не меняет", async () => {
    applyPalette("notebook");
    cloud.profile = { palette: "неизвестная", radius: "md", font: "sans" };
    await pullAndMergeFromCloud("u1");
    expect(document.documentElement.dataset.palette).toBe("notebook");
  });

  it("если аккаунт не загрузился, в облако ничего не пишется", async () => {
    cloud.error = { message: "сеть" };
    await expect(pullAndMergeFromCloud("u1")).rejects.toThrow();
    expect(cloud.saved).toEqual([]);
  });
});
