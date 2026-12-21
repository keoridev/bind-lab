import { describe, expect, it } from "vitest";
import { LEVELS_BY_TOPIC } from "@/entities/level";
import { findKeyForChar, TYPING_EXERCISES } from "./typingData";

describe("упражнения печати", () => {
  it("у каждого уровня печати есть упражнение", () => {
    for (const level of LEVELS_BY_TOPIC.typing) {
      expect(TYPING_EXERCISES[level.id], level.id).toBeDefined();
    }
  });

  it("каждый символ упражнения есть на виртуальной клавиатуре", () => {
    for (const [id, ex] of Object.entries(TYPING_EXERCISES)) {
      const variants: ["RU" | "EN", string][] = ex.forcedLayout
        ? [[ex.forcedLayout, ex.forcedLayout === "RU" ? ex.ru : ex.en]]
        : [["RU", ex.ru], ["EN", ex.en]];
      for (const [layout, text] of variants) {
        for (const ch of text) {
          expect(findKeyForChar(ch, layout), `${id} ${layout} «${ch}»`).not.toBeNull();
        }
      }
    }
  });

  it("уроки слепой печати используют только уже изученные буквы", () => {
    const HOME_RU = "фывапролджэ";
    const HOME_EN = "asdfghjkl;'";
    const TOP_RU = "йцукенгшщзхъ";
    const TOP_EN = "qwertyuiop[]";
    const BOTTOM_RU = "ячсмитьбю";
    const BOTTOM_EN = "zxcvbnm,.";
    const allowed: Record<string, [string, string]> = {
      typ_touch_left: ["фыва", "asdf"],
      typ_touch_right: ["олдж", "jkl;"],
      typ_touch_home: [HOME_RU, HOME_EN],
      typ_touch_gh: [HOME_RU, HOME_EN],
      typ_exam_home: [HOME_RU, HOME_EN],
      typ_touch_top_l: [HOME_RU + "йцуке", HOME_EN + "qwert"],
      typ_touch_top_r: [HOME_RU + "нгшщз", HOME_EN + "yuiop"],
      typ_touch_top: [HOME_RU + TOP_RU, HOME_EN + TOP_EN],
      typ_exam_top: [HOME_RU + TOP_RU, HOME_EN + TOP_EN],
      typ_touch_bottom_l: [HOME_RU + TOP_RU + "ячсм", HOME_EN + TOP_EN + "zxcv"],
      typ_touch_bottom_r: [HOME_RU + TOP_RU + BOTTOM_RU, HOME_EN + TOP_EN + BOTTOM_EN],
    };
    for (const [id, [ru, en]] of Object.entries(allowed)) {
      const ex = TYPING_EXERCISES[id];
      for (const ch of ex.ru.replace(/ /g, "")) {
        expect(ru, `${id} RU «${ch}»`).toContain(ch);
      }
      for (const ch of ex.en.replace(/ /g, "")) {
        expect(en, `${id} EN «${ch}»`).toContain(ch);
      }
    }
  });

  it("у экзаменов есть пороги, а у уроков с ослабленной подсказкой их нет", () => {
    for (const level of LEVELS_BY_TOPIC.typing) {
      if (level.isExam) {
        expect(level.minAccuracy, level.id).toBeDefined();
      }
      if (level.hintMode) {
        expect(level.isExam, level.id).toBeFalsy();
      }
    }
  });

  it("курс слепой печати разбит на этапы с небольшими шагами", () => {
    const touch = LEVELS_BY_TOPIC.typing.filter((l) => l.typingTrack === "touch");
    expect(touch.length).toBeGreaterThanOrEqual(16);
    const stages = new Map<string, number>();
    for (const l of touch) {
      stages.set(l.stageLabel ?? "", (stages.get(l.stageLabel ?? "") ?? 0) + 1);
    }
    expect(stages.size).toBe(5);
    // этапы идут подряд, без перемешивания
    const order = touch.map((l) => l.stageLabel);
    expect(order).toEqual([...order].sort());
  });
});

describe("курс «Предложения»", () => {
  it("фразы набираются с клавиатуры: без ё, длинного тире и ёлочек", async () => {
    const { PHRASE_POOLS } = await import("./phraseTexts");
    for (const pool of Object.values(PHRASE_POOLS)) {
      for (const text of [...pool.ru, ...pool.en]) {
        expect(text).not.toMatch(/[ёЁ—–«»]/);
        expect(text).toBe(text.trim());
      }
    }
  });

  it("«Удобные слова» — только домашний ряд", async () => {
    const { PHRASE_POOLS } = await import("./phraseTexts");
    const pool = PHRASE_POOLS.typ_phrase_home;
    for (const t of pool.ru) expect(t).toMatch(/^[фывапролджэ ]+$/);
    for (const t of pool.en) expect(t).toMatch(/^[asdfghjkl ]+$/);
  });

  it("сложность растёт: средняя длина фраз увеличивается по уровням", async () => {
    const { PHRASE_POOLS } = await import("./phraseTexts");
    const avg = (xs: string[]) => xs.reduce((s, x) => s + x.length, 0) / xs.length;
    const order = ["typ_phrase_simple", "typ_phrase_sentence", "typ_phrase_two", "typ_phrase_paragraph"];
    const lens = order.map((id) => avg(PHRASE_POOLS[id].ru));
    for (let i = 1; i < lens.length; i += 1) expect(lens[i]).toBeGreaterThan(lens[i - 1]);
  });
});
