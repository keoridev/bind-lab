import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { lastSeen, parseNames, readStudent } from "./classProgress";

const [a, b] = LEVELS_BY_TOPIC.typing;

describe("прогресс ученика для учителя", () => {
  it("считает пройденное и видит, где ребёнок застрял", () => {
    const view = readStudent({ completedLevelIds: [a.id], current: { levelId: b.id, mistakes: 6 } });
    expect(view.done.typing).toBe(1);
    expect(view.total).toBe(1);
    expect(view.current).toBe(`Печать: ${b.title}`);
    expect(view.stuck).toBe(true);
  });
  it("пройденный урок и пара ошибок — ещё не «застрял»", () => {
    expect(readStudent({ completedLevelIds: [a.id], current: { levelId: a.id, mistakes: 9 } }).stuck).toBe(false);
    expect(readStudent({ current: { levelId: a.id, mistakes: 2 } }).stuck).toBe(false);
  });
  it("пустой прогресс и мусор не ломают таблицу", () => {
    for (const raw of [{}, null, { completedLevelIds: 5, current: "x" }]) {
      expect(readStudent(raw)).toMatchObject({ total: 0, current: null, stuck: false });
    }
  });
});

describe("список имён", () => {
  it("делит по строкам и запятым, отделяет повторы и слишком длинные", () => {
    expect(parseNames("Сова\n лиса , Ёжик\nСОВА\n\nя\nОчень длинное имя ученика", ["Лиса"])).toEqual({
      names: ["Сова", "Ёжик"],
      repeated: ["лиса", "СОВА"],
      bad: ["я", "Очень длинное имя ученика"],
    });
  });
});

describe("когда занимался", () => {
  const now = new Date(2026, 11, 24, 12);
  it.each([
    [new Date(2026, 11, 24, 1), "сегодня"],
    [new Date(2026, 11, 23, 23), "вчера"],
    [new Date(2026, 11, 22), "2 дня назад"],
    [new Date(2026, 11, 13), "11 дней назад"],
    [new Date(2026, 11, 3), "21 день назад"],
  ])("%s → %s", (date, text) => expect(lastSeen(date.toISOString(), now)).toBe(text));
  it("без даты", () => expect(lastSeen(null, now)).toBe("ещё не было"));
});
