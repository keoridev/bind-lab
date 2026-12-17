import { describe, expect, it } from "vitest";
import { getExamAdvice } from "./examAdvice";

const base = {
  passed: false,
  accuracy: 100,
  cpm: 100,
  errors: 0,
  minAccuracy: 94,
  minCpm: 60,
};

describe("советы после экзамена", () => {
  it("при зачёте советов нет", () => {
    expect(
      getExamAdvice({ ...base, passed: true }, { isSequence: false })
    ).toEqual([]);
  });

  it("мало точности — советуют сбавить темп", () => {
    const tips = getExamAdvice(
      { ...base, accuracy: 80, errors: 9 },
      { isSequence: false, typingTrack: "touch" }
    );
    expect(tips.join(" ")).toMatch(/точность важнее/);
    expect(tips.join(" ")).not.toMatch(/ровно, без рывков/);
  });

  it("мало скорости — советуют ритм", () => {
    const tips = getExamAdvice(
      { ...base, cpm: 30 },
      { isSequence: false, typingTrack: "touch" }
    );
    expect(tips.join(" ")).toMatch(/ровно, без рывков/);
  });

  it("экзамен по клавишам отправляет в «Что за клавиша?»", () => {
    const tips = getExamAdvice(
      { ...base, accuracy: 70, minCpm: 0 },
      { isSequence: true, typingTrack: "keys" }
    );
    expect(tips.join(" ")).toMatch(/Что за клавиша/);
  });

  it("не больше пяти советов", () => {
    const tips = getExamAdvice(
      { ...base, accuracy: 50, cpm: 10 },
      { isSequence: false, typingTrack: "touch" }
    );
    expect(tips.length).toBeLessThanOrEqual(5);
    expect(tips.length).toBeGreaterThan(0);
  });
});
