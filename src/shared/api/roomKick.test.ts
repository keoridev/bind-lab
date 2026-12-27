import { describe, expect, it } from "vitest";
import { presentEntries } from "./roomKick";

describe("кто в комнате", () => {
  const owl = { id: "owl", visit: 1, kicked: ["fox:5"] };
  it("убранный исчезает из списка, даже если его компьютер завис", () => {
    expect(presentEntries({ owl: [owl], fox: [{ id: "fox", visit: 5, kicked: [] }] }).list).toEqual([owl]);
  });
  it("вошёл заново: снова в комнате", () => {
    expect(presentEntries({ owl: [owl], fox: [{ id: "fox", visit: 6, kicked: [] }] }).list).toHaveLength(2);
  });
});
