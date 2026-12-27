import { describe, expect, it } from "vitest";
import { latestEntries, newestBans } from "./roomKick";

describe("кто в комнате", () => {
  it("зависшая копия и вернувшийся игрок — это один человек", () => {
    const list = latestEntries({
      fox: [
        { id: "fox", name: "Лиса", visit: 9 },
        { id: "fox", name: "Лиса", visit: 5 },
      ],
      owl: [],
    });
    expect(list).toEqual([{ id: "fox", name: "Лиса", visit: 9 }]);
  });

  it("верен самый новый список убранных, даже если в нём уже никого", () => {
    const old = { rev: 1, list: [{ id: "fox", name: "Лиса" }] };
    const fresh = { rev: 2, list: [] };
    expect(newestBans([{ id: "owl", name: "Сова", bans: old }], fresh)).toBe(fresh);
    expect(newestBans([{ id: "owl", name: "Сова", bans: fresh }], old)).toBe(fresh);
  });
});
