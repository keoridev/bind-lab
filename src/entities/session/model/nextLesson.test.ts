import { beforeEach, describe, expect, it } from "vitest";
import { COURSE_TOPICS, LEVELS_BY_TOPIC } from "@/entities/level";
import { getNextLesson } from "./nextLesson";
import { sanitizePersistedSession, useSessionStore } from "./store";

const ids = (t: keyof typeof LEVELS_BY_TOPIC) => LEVELS_BY_TOPIC[t].map((l) => l.id);
const zero = () => useSessionStore.getInitialState().topicIndices;

describe("getNextLesson", () => {
  it("новичку — первый урок «Печати»", () => {
    expect(getNextLesson("typing", zero(), [])).toMatchObject({ topic: "typing", index: 0 });
  });

  it("пропускает пройденные и возвращается к незакрытым в начале раздела", () => {
    const mouse = ids("mouse");
    expect(getNextLesson("mouse", zero(), mouse.slice(0, 2))?.index).toBe(2);
    const last = { ...zero(), mouse: mouse.length - 1 };
    expect(getNextLesson("mouse", last, mouse.slice(1))?.index).toBe(0);
  });

  it("раздел пройден — ведёт в следующий, курс пройден — null", () => {
    expect(getNextLesson("mouse", zero(), ids("mouse"))?.topic).toBe("typing");
    expect(getNextLesson("typing", zero(), COURSE_TOPICS.flatMap(ids))).toBeNull();
  });
});

describe("стартовый экран", () => {
  beforeEach(() => useSessionStore.setState({ homeOpen: true, typingMode: "inspector" }));

  it("openLesson закрывает его и включает нужный режим печати", () => {
    const index = LEVELS_BY_TOPIC.typing.findIndex((l) => l.typingTrack === "touch");
    useSessionStore.getState().openLesson("typing", index);
    const s = useSessionStore.getState();
    expect([s.homeOpen, s.typingMode, s.topicIndices.typing]).toEqual([false, "touch", index]);
  });

  it("неготовый раздел из старого сохранения заменяется на «Печать»", () => {
    expect(sanitizePersistedSession({ activeTopic: "windows" }).activeTopic).toBe("typing");
  });
});
