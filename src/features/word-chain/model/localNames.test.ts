import { beforeEach, describe, expect, it } from "vitest";
import { plural } from "./labels";
import { LOCAL_MAX_PLAYERS, readLocalNames, saveLocalNames } from "./localNames";

describe("имена за одним компьютером", () => {
  beforeEach(() => localStorage.clear());

  it("сначала один соперник, старое имя не теряется", () => {
    expect(readLocalNames()).toEqual(["Игрок 2"]);
    localStorage.setItem("bindlab-chain-nick-2", "Снегирь");
    expect(readLocalNames()).toEqual(["Снегирь"]);
  });
  it("помнит всю компанию, но не больше, чем помещается", () => {
    saveLocalNames(["Лиса", "Ёжик", "Бобр"]);
    expect(readLocalNames()).toEqual(["Лиса", "Ёжик", "Бобр"]);
    saveLocalNames(Array.from({ length: 20 }, () => "Сова"));
    expect(readLocalNames()).toHaveLength(LOCAL_MAX_PLAYERS - 1);
  });
  it("испорченная запись не ломает игру", () => {
    localStorage.setItem("bindlab-chain-names", "{");
    expect(readLocalNames()).toEqual(["Игрок 2"]);
  });
});

it("склоняет ходы", () => {
  const say = (n: number) => plural(n, "ход", "хода", "ходов");
  expect([1, 2, 5, 11, 12, 21, 24].map(say)).toEqual(["1 ход", "2 хода", "5 ходов", "11 ходов", "12 ходов", "21 ход", "24 хода"]);
});
