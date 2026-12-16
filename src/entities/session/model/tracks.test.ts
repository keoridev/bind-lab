import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { isTrackFinished, trackLevels, trackScope, TRACKS } from "./tracks";

describe("треки", () => {
  const scratch = TRACKS["from-scratch"];

  it("в «С нуля за ПК» из Блокнота идут только beginner-уровни", () => {
    const notepad = trackLevels(scratch, "notepad");
    expect(notepad.length).toBeGreaterThan(0);
    expect(notepad.length).toBeLessThan(LEVELS_BY_TOPIC.notepad.length);
    expect(notepad.every((l) => l.difficulty === "beginner")).toBe(true);
    // базовые уровни идут подряд с начала модуля
    expect(notepad.map((l) => l.id)).toEqual(
      LEVELS_BY_TOPIC.notepad.slice(0, notepad.length).map((l) => l.id)
    );
  });

  it("остальные модули трека проходятся целиком", () => {
    expect(trackLevels(scratch, "mouse")).toEqual(LEVELS_BY_TOPIC.mouse);
  });

  it("трек завершён, когда пройден весь его объём", () => {
    const ids = trackScope(scratch).map((l) => l.id);
    expect(isTrackFinished(scratch, ids.slice(0, -1))).toBe(false);
    expect(isTrackFinished(scratch, ids)).toBe(true);
  });

  it("треки без потолка сложности не завершаются экраном", () => {
    const all = trackScope(TRACKS["speed-up"]).map((l) => l.id);
    expect(isTrackFinished(TRACKS["speed-up"], all)).toBe(false);
  });
});
