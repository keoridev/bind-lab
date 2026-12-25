import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { useSessionStore } from "@/entities/session";

const api = vi.hoisted(() => ({ loadStudent: vi.fn(), saveStudent: vi.fn() }));
vi.mock("../api/classApi", () => api);
vi.mock("@/shared/lib", async (original) => ({
  ...(await original<object>()),
  activeProfile: () => ({ id: "s-1", name: "Лиса", classCode: "12345678", studentId: "1" }),
}));
import { useStudentSync } from "./useStudentSync";

const [a, b] = LEVELS_BY_TOPIC.typing;
let root: Root;

function Probe() {
  useStudentSync();
  return null;
}
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const lastSave = () => api.saveStudent.mock.lastCall as [string, string, { completedLevelIds: string[] }, boolean];

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  api.loadStudent.mockReset().mockResolvedValue({ name: "Лиса", progress: { completedLevelIds: [b.id] } });
  api.saveStudent.mockReset().mockResolvedValue(undefined);
  useSessionStore.setState({ completedLevelIds: [a.id] });
  root = createRoot(document.createElement("div"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const start = () => act(async () => root.render(<Probe />));

it("складывает уроки из класса с уроками на компьютере и отправляет итог", async () => {
  await start();
  await wait(10);
  expect(useSessionStore.getState().completedLevelIds).toEqual([a.id, b.id]);
  expect(lastSave()[2].completedLevelIds).toEqual([a.id, b.id]);
  expect(lastSave()[3]).toBe(false);
});

it("без сети ничего не теряет и отправляет позже", async () => {
  api.loadStudent.mockRejectedValueOnce(new Error("нет сети"));
  await start();
  await wait(10);
  expect(api.saveStudent).not.toHaveBeenCalled();
  await wait(31_000);
  expect(lastSave()[2].completedLevelIds).toEqual([a.id, b.id]);
});

it("сброс прогресса доходит до базы, даже если первая отправка сорвалась", async () => {
  await start();
  await wait(10);
  api.saveStudent.mockRejectedValueOnce(new Error("нет сети"));
  act(() => useSessionStore.getState().resetAllProgress());
  await wait(5000);
  await wait(31_000);
  expect(lastSave()[2].completedLevelIds).toEqual([]);
  expect(lastSave()[3]).toBe(true);
});

it("если ученика убрали из класса, занятия идут дальше без базы", async () => {
  api.loadStudent.mockResolvedValue(null);
  await start();
  await wait(40_000);
  expect(api.saveStudent).not.toHaveBeenCalled();
  expect(useSessionStore.getState().completedLevelIds).toEqual([a.id]);
});

it("пройденный урок уходит сразу, минута на уроке — тоже видна учителю", async () => {
  await start();
  await wait(6000);
  api.saveStudent.mockClear();
  act(() => useSessionStore.setState({ completedLevelIds: [a.id, b.id, "typ_enter"] }));
  await wait(400);
  expect(api.saveStudent).toHaveBeenCalledTimes(1);
  api.saveStudent.mockClear();
  const current = LEVELS_BY_TOPIC.typing[useSessionStore.getState().topicIndices.typing].id;
  act(() => useSessionStore.setState({ levelTimeMs: { [current]: 30_000 } }));
  await wait(5000);
  expect(api.saveStudent).not.toHaveBeenCalled();
  act(() => useSessionStore.setState({ levelTimeMs: { [current]: 61_000 } }));
  await wait(5000);
  expect(api.saveStudent).toHaveBeenCalledTimes(1);
});
