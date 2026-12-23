import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { compareWithRecord, formatRecordTime, RECORD_MAX_MS, sanitizeLevelRecords } from "./levelRecords";
import { sanitizePersistedSession, useSessionStore } from "./store";

const id = LEVELS_BY_TOPIC.typing[0].id;

describe("рекорды уровней", () => {
  it("рекорд — только если стало быстрее хотя бы на десятую", () => {
    expect(compareWithRecord({}, id, 9000)).toEqual({ timeMs: 9000, previousMs: null, isRecord: true });
    expect(compareWithRecord({ [id]: 9000 }, id, 8000).isRecord).toBe(true);
    expect(compareWithRecord({ [id]: 9000 }, id, 8990).isRecord).toBe(false);
    expect(compareWithRecord({ [id]: 9000 }, id, 9500).isRecord).toBe(false);
  });
  it("хранилище оставляет лучшее время и не пишет слишком долгое", () => {
    const { saveLevelTime } = useSessionStore.getState();
    expect(saveLevelTime(id, 9000)?.isRecord).toBe(true);
    expect(saveLevelTime(id, 12000)?.isRecord).toBe(false);
    expect(useSessionStore.getState().levelRecords[id]).toBe(9000);
    expect(saveLevelTime(id, RECORD_MAX_MS + 1)).toBeNull();
    useSessionStore.getState().resetAllProgress();
    expect(useSessionStore.getState().levelRecords).toEqual({});
  });
  it("чистит сохранённые данные", () => {
    expect(sanitizeLevelRecords({ [id]: 5000, x: 1, y: "2" }, (k) => k === id)).toEqual({ [id]: 5000 });
    expect(sanitizePersistedSession({ levelRecords: { [id]: 5000, gone: 7, np1: -1 } }).levelRecords).toEqual({ [id]: 5000 });
    expect(sanitizePersistedSession({}).levelRecords).toEqual({});
  });
  it("время по-русски", () => {
    expect([9840, 59_940, 59_960, 65_000].map(formatRecordTime)).toEqual(["9,8 с", "59,9 с", "1 мин 00 с", "1 мин 05 с"]);
  });
});
