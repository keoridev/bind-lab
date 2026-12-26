import { describe, expect, it } from "vitest";
import { type ChainGameState, expireChainTime, startChainMatch, submitChainWord } from "./chainEngine";
import { type ChainVersion, compareVersions, packChain, unpackChain } from "./chainSync";

const start = startChainMatch({
  players: [
    { id: "a", name: "Сова" },
    { id: "b", name: "Лиса" },
  ],
  startingLetter: "К",
  startingPlayerIndex: 0,
  category: "all",
  initialTimeMs: 60_000,
  nowMs: 1_000,
});

/** Компьютер принимает чужое состояние только если оно новее. */
function receive(mine: { state: ChainGameState; version: ChainVersion }, theirs: typeof mine) {
  return compareVersions(theirs.version, mine.version) > 0 ? theirs : mine;
}

describe("обмен состоянием цепочки", () => {
  it("если сообщения разминулись, у обоих один и тот же победитель", () => {
    // Сова успевает назвать слово, а у Лисы в этот же миг её время уже кончилось
    const owl = { state: submitChainWord(start, "кот", 60_900), version: { rev: 2, by: "a", forced: false } };
    const fox = { state: expireChainTime(start), version: { rev: 2, by: "b", forced: true } };
    expect(owl.state.winnerId).not.toBe(fox.state.winnerId);

    const atOwl = receive(owl, fox);
    const atFox = receive(fox, owl);
    expect(atOwl.state).toBe(atFox.state);
    // Свой ход важнее решения соперника за него
    expect(atOwl.state).toBe(owl.state);
  });

  it("старое состояние не заменяет новое", () => {
    const v = (rev: number, by = "a", forced = false) => ({ rev, by, forced });
    expect(compareVersions(v(3), v(2, "b"))).toBeGreaterThan(0);
    expect(compareVersions(v(2), v(3, "b", true))).toBeLessThan(0);
    expect(compareVersions(v(2), v(2))).toBe(0);
    expect(Math.sign(compareVersions(v(2), v(2, "b")))).toBe(-Math.sign(compareVersions(v(2, "b"), v(2))));
  });

  it("часы другого компьютера не съедают время хода", () => {
    const wire = packChain(start, { rev: 1, by: "a", forced: false }, 6_000);
    // На этом компьютере часы спешат на сорок секунд
    const { state } = unpackChain(wire, 46_000);
    expect(46_000 - state.turnStartedAtMs).toBe(5_000);
    expect(state).toEqual({ ...start, turnStartedAtMs: 41_000 });
  });
});
