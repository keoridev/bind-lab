import { describe, expect, it } from "vitest";
import { pickTeller, visitKey } from "./roomVisit";

const peer = (id: string, joinedAt: number, visit = 1) => ({ id, joinedAt, visit });
const keys = (...list: ReturnType<typeof peer>[]) => new Set(list.map(visitKey));

describe("кто встречает вошедших", () => {
  const owl = peer("owl", 1);
  const fox = peer("fox", 2);

  it("тот, кто в комнате дольше всех", () => {
    expect(pickTeller(keys(owl, fox), [owl, fox, peer("bee", 3)])).toBe(owl);
  });
  it("никто, если новых нет", () => {
    expect(pickTeller(keys(owl, fox), [owl])).toBeNull();
  });
  it("после быстрого F5 игрок тот же, но рассказать ему всё равно надо", () => {
    expect(pickTeller(keys(owl, fox), [peer("owl", 1, 2), fox])).toBe(fox);
  });
});
