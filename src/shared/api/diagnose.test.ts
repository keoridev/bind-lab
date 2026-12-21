import { describe, expect, it } from "vitest";
import { diagnoseSupabase, explainDiagnosis, looksLikeSupabaseUrl } from "./diagnose";

const resp = (status: number) => (async () => ({ status }) as Response) as unknown as typeof fetch;

describe("diagnoseSupabase", () => {
  it("без ключей — не настроено", async () => {
    expect((await diagnoseSupabase(undefined, "k")).kind).toBe("not-configured");
    expect((await diagnoseSupabase("https://a.supabase.co", "")).kind).toBe("not-configured");
  });
  it("различает неверный ключ, паузу и недоступность", async () => {
    expect((await diagnoseSupabase("https://a.supabase.co/", "k", resp(401))).kind).toBe("bad-key");
    expect((await diagnoseSupabase("https://a.supabase.co", "k", resp(540))).kind).toBe("paused-or-down");
    const boom = (async () => { throw new TypeError("fail"); }) as unknown as typeof fetch;
    expect((await diagnoseSupabase("https://abcdefghijklmnopqrst.supabase.co", "k", boom)).kind).toBe("unreachable");
    expect((await diagnoseSupabase("https://YOUR_PROJECT_REF.supabase.co", "k", boom)).kind).toBe("bad-url");
    expect((await diagnoseSupabase("https://a.supabase.co", "k", resp(200))).kind).toBe("ok");
  });
  it("обращается к health без двойного слэша", async () => {
    let seen = "";
    const spy = (async (u: string) => { seen = u; return { status: 200 } as Response; }) as unknown as typeof fetch;
    await diagnoseSupabase("https://a.supabase.co/", "k", spy);
    expect(seen).toBe("https://a.supabase.co/auth/v1/health");
  });
});

describe("explainDiagnosis", () => {
  it("при рабочем Supabase указывает на Realtime и причину", () => {
    const e = explainDiagnosis({ kind: "ok" }, "Unauthorized");
    expect(e.steps.join(" ")).toContain("Allow public access");
    expect(e.steps.join(" ")).toContain("Unauthorized");
  });
});

describe("looksLikeSupabaseUrl", () => {
  it("узнаёт настоящий адрес и отбрасывает заглушку, ссылку на панель и пробелы", () => {
    expect(looksLikeSupabaseUrl("https://abcdefghijklmnopqrst.supabase.co")).toBe(true);
    expect(looksLikeSupabaseUrl("https://abcdefghijklmnopqrst.supabase.co/")).toBe(true);
    expect(looksLikeSupabaseUrl("https://YOUR_PROJECT_REF.supabase.co")).toBe(false);
    expect(looksLikeSupabaseUrl("https://supabase.com/dashboard/project/abcdefghijklmnopqrst")).toBe(false);
    expect(looksLikeSupabaseUrl("abcdefghijklmnopqrst.supabase.co")).toBe(false);
  });
});
