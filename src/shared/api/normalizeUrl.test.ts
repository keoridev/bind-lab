import { describe, expect, it } from "vitest";
import { normalizeSupabaseUrl } from "./normalizeUrl";

describe("normalizeSupabaseUrl", () => {
  it("обрезает хвост /rest/v1, слэш и пробелы", () => {
    const root = "https://socwjolxdjywigvelrru.supabase.co";
    expect(normalizeSupabaseUrl(`${root}/rest/v1`)).toBe(root);
    expect(normalizeSupabaseUrl(`${root}/`)).toBe(root);
    expect(normalizeSupabaseUrl(` "${root}" `)).toBe(root);
    expect(normalizeSupabaseUrl(root)).toBe(root);
  });
  it("не трогает чужое и пустое", () => {
    expect(normalizeSupabaseUrl(undefined)).toBeUndefined();
    expect(normalizeSupabaseUrl("http://fake.supabase.local")).toBe("http://fake.supabase.local");
  });
});
