import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { broadcastCount, FakeWebSocket, goOffline, goOnline, resetFakeRealtime } from "@/shared/testing/fakeRealtime";

const toastInfo = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { info: toastInfo, error: vi.fn(), success: vi.fn() } }));

// Партия проигрывается целиком: на загруженном компьютере пяти секунд мало
vi.setConfig({ testTimeout: 30_000 });

/** Один компьютер в классе: своя копия приложения и своё подключение. */
interface Computer {
  text: () => string;
  room: () => string;
  click: (label: string | RegExp) => Promise<void>;
  fill: (value: string, selector: string) => Promise<void>;
  close: () => Promise<void>;
  /** Пропал и вернулся интернет. */
  /** Слово, которое сейчас печатают в гонке. */
  firstWord: () => string;
  /** Текст внутри найденного места. */
  find: (selector: string) => string;
  offline: () => void;
  online: () => void;
}

const opened: { root: Root; box: HTMLElement }[] = [];
/** Время идёт короткими шагами: между ними React успевает перерисовать экран. */
async function wait(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 250) {
    await act(() => vi.advanceTimersByTimeAsync(Math.min(250, left)));
  }
}

async function open(name: string, url: string, saved: Record<string, string> = {}): Promise<Computer> {
  localStorage.clear();
  for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
  if (name) localStorage.setItem("bindlab-duel-nick", name);
  vi.resetModules();
  const Socket = class extends FakeWebSocket {};
  vi.stubGlobal("WebSocket", Socket);
  const { GamesPage } = await import("./GamesPage");
  let search = "";
  function Probe() {
    search = useLocation().search;
    return null;
  }
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  const entry = { root, box };
  opened.push(entry);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={[url]}>
        <GamesPage />
        <Probe />
      </MemoryRouter>
    )
  );
  await wait(300);
  return {
    text: () => box.textContent ?? "",
    room: () => new URLSearchParams(search).get("room") ?? "",
    click: async (label) => {
      const button = [...box.querySelectorAll("button")].find((b) =>
        typeof label === "string"
          ? b.textContent?.trim() === label || b.getAttribute("aria-label") === label
          : label.test(b.textContent ?? "")
      );
      if (!button) throw new Error(`Нет кнопки ${String(label)}: ${box.textContent}`);
      await act(async () => button.click());
      await wait(700);
    },
    fill: async (value, selector) => {
      const input = box.querySelector<HTMLInputElement>(selector);
      if (!input) throw new Error(`Нет поля ${selector}`);
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
    },
    close: async () => {
      opened.splice(opened.indexOf(entry), 1);
      await act(async () => root.unmount());
      box.remove();
    },
    firstWord: () => box.querySelector("[data-race-caret]")?.textContent ?? "",
    find: (selector) => box.querySelector(selector)?.textContent ?? "",
    offline: () => goOffline(Socket),
    online: () => goOnline(Socket),
  };
}

const KEPT = "bindlab-open-game";
/** F5: React игру не закрывает, вкладка просто открывается заново с тем же хранилищем. */
async function refresh(c: Computer, name: string, url: string): Promise<Computer> {
  window.dispatchEvent(new Event("pagehide"));
  const tab = { ...sessionStorage } as Record<string, string>;
  const disk = { ...localStorage } as Record<string, string>;
  await c.close();
  expect(sessionStorage.getItem(KEPT)).toBeNull();
  for (const [key, value] of Object.entries(tab)) sessionStorage.setItem(key, value);
  return open(name, url, disk);
}

const CREATE = { race: /Я веду урок/, chain: /Создать/, party: /Создать комнату/, class: /Создать комнату/ };
/** Комната игр классом создаётся со страницы любой из них. */
const PAGE = { race: "race", chain: "chain", party: "party", class: "typo" };
const START = "Начать гонку для всех";

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("WebSocket", FakeWebSocket);
  vi.stubGlobal("fetch", async () => new Response("[]", { headers: { "content-type": "application/json" } }));
  vi.stubEnv("VITE_SUPABASE_URL", "http://localhost:54321");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "test");
  // Как в новом Chrome: возвращает Promise, и эффект не должен отдать его React
  Element.prototype.scrollIntoView = (() => Promise.resolve()) as never;
  sessionStorage.clear();
  // Клиенты Supabase всех «компьютеров» живут в одной вкладке: предупреждение об этом не нужно
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.useFakeTimers();
});

afterEach(async () => {
  for (const { root, box } of opened.splice(0)) {
    await act(async () => root.unmount());
    box.remove();
  }
  Reflect.deleteProperty(navigator, "locks");
  resetFakeRealtime();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe.each(["race", "chain", "party", "class"] as const)("комната игры %s", (game) => {
  it.each(["по коду", "по ссылке"])("вход %s: связь держится, если имя уже сохранено", async (how) => {
    const host = await open("Сова", `/games?game=${PAGE[game]}`);
    await host.click(CREATE[game]);
    const code = host.room();
    expect(code).toMatch(/^\d{4}$/);

    const guest = await open("Лиса", `/games?game=${game}${how === "по ссылке" ? `&room=${code}` : ""}`);
    if (how === "по коду") {
      await guest.fill(code, 'input[inputmode="numeric"]');
      await guest.click("Войти");
    }
    // Дольше, чем проверка комнаты: раньше она через 4 секунды закрывала свой же канал
    await wait(8000);
    for (const computer of [host, guest]) {
      expect(computer.text()).toContain("на связи");
      expect(computer.text()).toContain("Сова");
      expect(computer.text()).toContain("Лиса");
    }
  });
});

describe("ведущий гонки", () => {
  async function room() {
    const host = await open("Сова", "/games?game=race");
    await host.click(CREATE.race);
    const url = `/games?game=race&room=${host.room()}`;
    // Ключ создателя лежит в его вкладке, у остальных его нет
    const owned = sessionStorage.getItem("bindlab-race-owner")!;
    sessionStorage.clear();
    const first = await open("Лиса", url);
    await wait(1000);
    const second = await open("Ёжик", url);
    await wait(1000);
    return { host, first, second, url, owned };
  }

  it("если создатель вышел, ведёт первый вошедший, а после возвращения снова создатель", async () => {
    const { host, first, second, url, owned } = await room();
    expect(host.text()).toContain(START);
    expect(first.text()).not.toContain(START);

    await host.close();
    await wait(2000);
    expect(first.text()).not.toContain(START);
    await wait(6000);
    expect(first.text()).toContain(START);
    expect(second.text()).not.toContain(START);
    expect(second.text()).toContain("Ждём, пока Лиса");

    sessionStorage.setItem("bindlab-race-owner", owned);
    const back = await open("Сова", url);
    await wait(1500);
    expect(back.text()).toContain(START);
    expect(first.text()).not.toContain(START);
    expect(second.text()).toContain("Ждём, пока Сова");
  });

  it("новый ведущий запускает гонку у всех", async () => {
    const { host, first, second } = await room();
    await host.close();
    await wait(8000);
    await first.click(new RegExp(START));
    await wait(3000);
    for (const computer of [first, second]) expect(computer.text()).toContain("Печатай текст");
  });
});

describe("итог цепочки", () => {
  async function match() {
    const owl = await open("Сова", "/games?game=chain");
    await owl.click(CREATE.chain);
    const url = `/games?game=chain&room=${owl.room()}`;
    const fox = await open("Лиса", url);
    const seat = sessionStorage.getItem("bindlab-room-seat")!;
    await wait(1500);
    return { owl, fox, url, seat };
  }
  /** Все по очереди пропускают ходы, пока партия не кончится. */
  async function skipAll(players: Computer[]) {
    for (let i = 0; i < 10; i++) {
      for (const p of players) if (p.text().includes("Твой ход")) await p.click(/Пропустить/);
    }
  }
  function expectOneWinner(players: Computer[]) {
    const won = players.filter((p) => p.text().includes("Победа!"));
    const lost = players.filter((p) => p.text().includes("Побеждает"));
    expect([won.length, lost.length]).toEqual([1, 1]);
    expect(lost[0].text()).toContain(`Побеждает ${won[0] === players[0] ? "Сова" : "Лиса"}`);
  }

  it("победитель видит победу, соперник видит его имя", async () => {
    const { owl, fox } = await match();
    await owl.click("Начать игру");
    await skipAll([owl, fox]);
    expectOneWinner([owl, fox]);
  });

  it("когда время вышло, итог у обоих одинаковый", async () => {
    const { owl, fox } = await match();
    await owl.click("Начать игру");
    await wait(100_000);
    expectOneWinner([owl, fox]);
  });

  it("после обновления страницы игрок остаётся в партии", async () => {
    const { owl, fox, url, seat } = await match();
    await owl.click("Начать игру");
    await fox.close();
    await wait(500);
    sessionStorage.setItem("bindlab-room-seat", seat);
    const nav = vi
      .spyOn(performance, "getEntriesByType")
      .mockReturnValue([{ type: "reload" }] as unknown as PerformanceEntryList);
    const back = await open("Лиса", url);
    nav.mockRestore();
    await wait(1500);
    await skipAll([owl, back]);
    expectOneWinner([owl, back]);
  });
});

/** Как в браузере: номером игрока владеет одна вкладка. Закрытая вкладка его отпускает. */
function stubLocks() {
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: async (_: string, __: object, run: (lock: object) => unknown) => run({}) },
  });
}

describe.each(["race", "chain", "party", "class"] as const)("ведущий убирает игрока, %s", (game) => {
  it("войти снова нельзя, пока ведущий не вернёт", async () => {
    stubLocks();
    const host = await open("Сова", `/games?game=${PAGE[game]}`);
    await host.click(CREATE[game]);
    const url = `/games?game=${game}&room=${host.room()}`;
    sessionStorage.clear();
    const fox = await open("Лиса", url);
    const foxDevice = localStorage.getItem("bindlab-player-id")!;
    sessionStorage.clear();
    const bee = await open("Ёжик", url);
    sessionStorage.clear();
    await wait(1500);
    expect(bee.text()).not.toContain("Убрать");
    await host.click("Убрать игрока Лиса");
    toastInfo.mockClear();
    await host.click("Точно убрать игрока Лиса?");
    await wait(1000);
    const KICKED = [[expect.stringContaining("Ведущий убрал тебя из комнаты")]];
    expect(toastInfo.mock.calls).toEqual(KICKED);
    expect(fox.room()).toBe("");
    expect(bee.text()).not.toContain("Лиса");
    expect(host.text()).toContain("Больше не войдут:Лиса");
    const inRoom = (c: Computer) => c.text().includes(game === "race" ? "Участники: 3" : "В комнате: 3");

    // Сам по коду
    toastInfo.mockClear();
    const enter = async () => {
      // На общей странице игр имя берётся из памяти браузера, а в тесте она одна на всех
      if (game === "class") await fox.fill("Лиса", "#class-player-name");
      await fox.fill(host.room(), 'input[inputmode="numeric"]');
      await fox.click("Войти");
      await wait(1500);
    };
    await enter();
    expect(toastInfo.mock.calls).toEqual(KICKED);
    expect(fox.room()).toBe("");

    // Закрыл вкладку, открыл новую и назвался иначе
    toastInfo.mockClear();
    sessionStorage.clear();
    const again = await open("Хитрец", url, { "bindlab-player-id": foxDevice });
    await wait(1500);
    expect(toastInfo.mock.calls).toEqual(KICKED);
    expect(bee.text()).not.toContain("Хитрец");
    await again.close();

    await host.click("Вернуть");
    await wait(500);
    expect(host.text()).not.toContain("Больше не войдут");
    await enter();
    expect(inRoom(host)).toBe(true);
    expect(host.text()).toContain("Лиса");
  });

  it("запрет не пропадает, когда ведущий вышел", async () => {
    stubLocks();
    const host = await open("Сова", `/games?game=${PAGE[game]}`);
    await host.click(CREATE[game]);
    const url = `/games?game=${game}&room=${host.room()}`;
    sessionStorage.clear();
    const fox = await open("Лиса", url);
    const foxDevice = localStorage.getItem("bindlab-player-id")!;
    sessionStorage.clear();
    await open("Ёжик", url);
    sessionStorage.clear();
    const last = await open("Бобр", url);
    await wait(1000);
    await host.click("Убрать игрока Лиса");
    await host.click("Точно убрать игрока Лиса?");
    await fox.close();
    await host.close();
    await wait(10_000);
    sessionStorage.clear();
    toastInfo.mockClear();
    await open("Лиса", url, { "bindlab-player-id": foxDevice });
    await wait(1500);
    expect(toastInfo.mock.calls).toEqual([[expect.stringContaining("Ведущий убрал тебя")]]);
    expect(last.text()).not.toContain("Лиса");
  });
});

describe("вкладка закрылась посреди игры", () => {
  /** Комната на троих; «Лиса» закрывает вкладку и открывает сайт заново. */
  async function comeback(game: "race" | "chain" | "party", startLabel: RegExp, awayMs: number, option?: string) {
    stubLocks();
    const host = await open("Сова", `/games?game=${PAGE[game]}`);
    await host.click(CREATE[game]);
    const url = `/games?game=${game}&room=${host.room()}`;
    const code = host.room();
    sessionStorage.clear();
    const bee = await open("Ёжик", url);
    sessionStorage.clear();
    const fox = await open("Лиса", url);
    const saved = { ...localStorage } as Record<string, string>;
    await wait(1500);
    if (option) await host.click(option);
    await host.click(startLabel);
    await wait(3000);
    const play = async (leave: () => Promise<void>) => {
      await leave();
      await fox.close();
      sessionStorage.clear();
      await wait(awayMs);
    };
    const back = async () => {
      const c = await open("Лиса", `/games`, saved);
      expect(c.text()).toContain(`Твоя последняя комната ${code}`);
      await c.click("Вернуться");
      await wait(3000);
      return c;
    };
    return { host, bee, fox, play, back };
  }

  it.each(["chain", "party"] as const)("%s: выбыл, вернулся одной кнопкой и снова ходит", async (game) => {
    const { host, bee, play, back } = await comeback(game, /Начать игру \(3\)/, 11_000, game === "party" ? "30" : undefined);
    await play(async () => {});
    expect(host.text()).toContain("В игре 2 из 3");
    const fox = await back();
    for (const c of [host, bee, fox]) expect(c.text()).toContain("В игре 3 из 3");
  });

  it("гонка: продолжает с того же слова", async () => {
    const { host, fox, play, back } = await comeback("race", /Начать гонку/, 5000);
    expect(fox.text()).toContain("Печатай текст");
    await play(async () => {
      const first = fox.firstWord();
      await fox.fill(`${first} `, 'input[aria-label="Поле ввода слова"]');
      await wait(1500);
    });
    const again = await back();
    expect(again.text()).toContain("Печатай текст");
    expect(again.text()).toContain("1 из 15");
    expect(host.text()).toContain("Лиса");
  });
});

describe.each(["race", "chain", "party", "class"] as const)("обрыв связи, %s", (game) => {
  it("интернет вернулся: игрок сам снова в комнате", async () => {
    const host = await open("Сова", `/games?game=${PAGE[game]}`);
    await host.click(CREATE[game]);
    const fox = await open("Лиса", `/games?game=${game}&room=${host.room()}`);
    await wait(1500);
    fox.offline();
    await wait(20_000);
    expect(host.text()).not.toContain("Лиса");
    fox.online();
    await wait(15_000);
    expect(host.text()).toContain("Лиса");
    expect(fox.text()).toContain("на связи");
  });
});

describe("цепочка компанией", () => {
  const NAMES = ["Сова", "Лиса", "Ёжик", "Бобр", "Енот"];
  async function company(names = NAMES) {
    const all: Computer[] = [];
    for (const name of names) {
      const c = await open(name, all.length === 0 ? "/games?game=chain" : `/games?game=chain&room=${all[0].room()}`);
      if (all.length === 0) await c.click(CREATE.chain);
      all.push(c);
      sessionStorage.clear();
    }
    await wait(1500);
    return all;
  }
  const turnOf = (all: Computer[]) => all.findIndex((c) => c.text().includes("Твой ход!"));

  it("играют все, кто вошёл в комнату, и ходят по очереди", async () => {
    const all = await company();
    for (const c of all) for (const name of NAMES) expect(c.text()).toContain(name);
    await all[0].click("Начать игру (5)");
    const seen = new Set<number>();
    for (let i = 0; i < NAMES.length; i += 1) {
      expect(all.filter((c) => c.text().includes("Твой ход!"))).toHaveLength(1);
      const turn = turnOf(all);
      seen.add(turn);
      await all[turn].click(/Пропустить/);
    }
    expect(seen.size).toBe(NAMES.length);
  });

  it("время выбивает по одному, и у всех один и тот же победитель", async () => {
    const all = await company(NAMES.slice(0, 3));
    await all[0].click("Начать игру (3)");
    await wait(280_000);
    const won = all.filter((c) => c.text().includes("Победа!"));
    expect(won).toHaveLength(1);
    const winner = NAMES[all.indexOf(won[0])];
    for (const c of all) if (c !== won[0]) expect(c.text()).toContain(`Побеждает ${winner}`);
  });

  it("кто закрыл вкладку, того не ждут до конца его времени", async () => {
    const all = await company(NAMES.slice(0, 4));
    await all[0].click("Начать игру (4)");
    const gone = turnOf(all);
    await all[gone].close();
    const rest = all.filter((_, i) => i !== gone);
    await wait(16_000);
    expect(turnOf(rest)).toBeGreaterThanOrEqual(0);
    for (const c of rest) expect(c.text()).toContain("выходит из игры");
  });

  it("ведущий убирает игрока посреди партии, и игра идёт без него", async () => {
    const all = await company(NAMES.slice(0, 4));
    await all[0].click("Начать игру (4)");
    await all[0].click("Убрать");
    await all[0].click("Точно?");
    await wait(500);
    expect(all.filter((c) => c.room() === "")).toHaveLength(1);
    for (const c of all) if (c.room()) expect(c.text()).toContain("В игре 3 из 4");
  });

  it("ушедший выбывает, даже если ход не его", async () => {
    const all = await company(NAMES.slice(0, 4));
    await all[0].click("Начать игру (4)");
    const turn = turnOf(all);
    const quitter = turn === 3 ? 2 : 3;
    await all[quitter].close();
    await wait(13_000);
    expect(turnOf(all.filter((_, i) => i !== quitter))).toBeGreaterThanOrEqual(0);
    expect(all[turn].text()).toContain("Твой ход!");
    expect(all[turn].text()).toContain("В игре 3 из 4");
  });

  it("опоздавший смотрит партию и попадает в следующую", async () => {
    const all = await company(NAMES.slice(0, 3));
    await all[0].click("Начать игру (3)");
    const late = await open("Филин", `/games?game=chain&room=${all[0].room()}`);
    await wait(2500);
    expect(late.text()).toContain("Ты войдёшь в следующую игру");
    expect(late.text()).toContain("Ходит");
    await all[0].click("Завершить игру");
    await all[0].click("Начать игру (4)");
    expect(late.text()).not.toContain("Ты войдёшь в следующую игру");
  });

  it("одного вошедшего встречает один компьютер, а не вся комната", async () => {
    const all = await company();
    await all[0].click("Начать игру (5)");
    const before = broadcastCount();
    await open("Филин", `/games?game=chain&room=${all[0].room()}`);
    await wait(2500);
    expect(broadcastCount() - before).toBeLessThanOrEqual(1);
  });
});

describe("цепочка всем классом", () => {
  const WORDS: Record<string, string[]> = JSON.parse(
    '{"А":["арбуз","аист","ананас"],"К":["кот","книга","карта"]}'
  );
  async function classroom(names: string[]) {
    const all: Computer[] = [];
    for (const name of names) {
      const url = all.length === 0 ? "/games?game=party" : `/games?game=party&room=${all[0].room()}`;
      const c = await open(name, url);
      if (all.length === 0) await c.click(CREATE.party);
      all.push(c);
      // У каждого компьютера своё место в комнате
      if (all.length === 1) sessionStorage.clear();
    }
    await wait(1500);
    return all;
  }
  const turnOf = (all: Computer[]) => all.findIndex((c) => c.text().includes("Твой ход!"));

  it("слово игрока видят все, а время выбивает остальных до одного победителя", async () => {
    const all = await classroom(["Сова", "Лиса", "Ёжик"]);
    expect(all[1].text()).not.toContain("Начать игру");
    await all[0].click("Начать игру (3)");
    await wait(500);
    const i = turnOf(all);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(all.filter((c) => c.text().includes("Твой ход!"))).toHaveLength(1);

    const { getDictionarySet } = await import("@/features/word-chain/model/dictionary");
    const letter = all[i].text().match(/Слово на([А-Я])/)![1].toLowerCase();
    const word = (WORDS[letter.toUpperCase()] ?? [...getDictionarySet("all")].filter((w) => w.startsWith(letter)))[0];
    await all[i].fill(word, 'input[aria-label="Твоё слово"]');
    await all[i].click("Ответить");
    for (const c of all) expect(c.text().toLowerCase()).toContain(`уже назвали: 1${word}`);
    expect(turnOf(all)).not.toBe(i);

    await wait(40_000);
    const won = all.filter((c) => c.text().includes("Победа! Ты последний герой"));
    expect(won).toHaveLength(1);
    const winner = ["Сова", "Лиса", "Ёжик"][all.indexOf(won[0])];
    for (const c of all) if (c !== won[0]) expect(c.text()).toContain(`Побеждает ${winner}`);
  });

  it("ведущий ушёл посреди игры: игру ведёт следующий, и она доходит до конца", async () => {
    const all = await classroom(["Сова", "Лиса", "Ёжик"]);
    await all[0].click("Начать игру (3)");
    await wait(500);
    await all[0].close();
    await wait(60_000);
    const rest = all.slice(1);
    expect(rest.filter((c) => c.text().includes("Победа!"))).toHaveLength(1);
    expect(rest.filter((c) => c.text().includes("Побеждает"))).toHaveLength(1);
    expect(rest.filter((c) => c.text().includes("Сыграть ещё раз"))).toHaveLength(1);
  });
});

describe("гонка команд", () => {
  it("все видят одни и те же команды", async () => {
    const host = await open("Сова", "/games?game=race");
    await host.click(CREATE.race);
    sessionStorage.clear();
    const guest = await open("Лиса", `/games?game=race&room=${host.room()}`);
    await wait(1500);
    await host.click("Две команды");
    expect(host.text()).toContain("Снегири: 1");
    expect(host.text()).toContain("Синицы: 1");
    await host.click(new RegExp(START));
    const teams = [host, guest].map((c) => c.text().match(/Твоя команда: (Снегири|Синицы)/)?.[1]);
    expect(new Set(teams)).toEqual(new Set(["Снегири", "Синицы"]));
    await wait(3000);
    for (const c of [host, guest]) expect(c.text()).toContain("Скорость команды");
  });
});

describe("игры классом", () => {
  async function room() {
    stubLocks();
    const host = await open("Сова", "/games?game=typo");
    await host.click(CREATE.class);
    const url = `/games?game=class&room=${host.room()}`;
    sessionStorage.clear();
    const fox = await open("Лиса", url);
    const device = localStorage.getItem("bindlab-player-id")!;
    await wait(1500);
    return { host, fox, url, device };
  }
  /** Печатает верный ответ на показанную опечатку. */
  async function fix(c: Computer, times: number) {
    const { TYPOS } = await import("@/features/class-games/model/typos");
    for (let i = 0; i < times; i++) {
      const pair = TYPOS.find(([wrong]) => c.find("[data-testid=typo-word]") === wrong)!;
      await c.fill(pair[1], 'input[aria-label="Напечатай слово без ошибки"]');
    }
  }

  it("игру меняет ведущий, заново никто не заходит, счёт видят все", async () => {
    const { host, fox } = await room();
    expect(fox.text()).toContain("Сейчас будет «Найди опечатку»");
    expect(fox.text()).toContain("Ждём, когда Сова нажмёт");
    await host.click("Снеговик тает");
    expect(fox.text()).toContain("Сейчас будет «Снеговик тает»");
    await host.click("Найди опечатку");
    await host.click(/Начать, играют/);
    await wait(3500);
    await fix(fox, 3);
    await fix(host, 1);
    await wait(3000);
    expect(host.find("[data-testid=scoreboard]")).toMatch(/1.*Лиса3.*2.*Сова1/);
    await wait(64_000);
    expect(fox.text()).toContain("Победа! Ты на первом месте");
    expect(host.text()).toContain("Побеждает Лиса");
    await host.click("Другая игра");
    expect(fox.text()).toContain("Сейчас будет");
  });

  it("рекорд не пропадает, если ведущий сразу начинает новую игру", async () => {
    const { host, fox } = await room();
    await host.click(/Начать, играют/);
    await wait(3500);
    await fix(fox, 3);
    await fix(host, 3);
    for (let i = 0; i < 260 && !fox.text().includes("Считаем очки класса"); i++) await wait(250);
    expect(fox.text()).toContain("Считаем очки класса");
    await host.click("Другая игра");
    await host.click(/Начать, играют/);
    await wait(500);
    const saved = JSON.parse(localStorage.getItem("bindlab-progress-v3")!) as { state: { gameStats: { typoBest: number } } };
    expect(saved.state.gameStats.typoBest).toBe(3);
  });

  it("закрыл вкладку посреди раунда: счёт и место остаются", async () => {
    const { host, fox, url, device } = await room();
    await host.click(/Начать, играют/);
    await wait(3500);
    await fix(fox, 4);
    await wait(1500);
    const round = localStorage.getItem("bindlab-class-round")!;
    const seat = localStorage.getItem("bindlab-room-seat")!;
    await fox.close();
    await wait(3000);
    expect(host.find("[data-testid=scoreboard]")).toContain("Лиса4");
    sessionStorage.clear();
    const back = await open("Лиса", url, {
      "bindlab-player-id": device,
      "bindlab-class-round": round,
      "bindlab-room-seat": seat,
    });
    await wait(2000);
    expect(back.text()).toContain("Исправлено: 4");
    await fix(back, 1);
    await wait(1500);
    expect(host.find("[data-testid=scoreboard]")).toMatch(/1.*Лиса5.*2.*Сова0/);
  });

  it("опоздавший сразу играет вместе со всеми", async () => {
    const { host, fox, url } = await room();
    await host.click(/Начать, играют/);
    await wait(10_000);
    await fix(fox, 2);
    await wait(1500);
    sessionStorage.clear();
    const late = await open("Ёжик", url);
    await wait(2000);
    expect(late.text()).toContain("Напечатай правильно");
    expect(late.find("[data-testid=scoreboard]")).toContain("Лиса2");
  });

  it("ёлку наряжают вместе: раунд кончается у всех, как только она готова", async () => {
    const { host, fox } = await room();
    await host.click("Наряди ёлку");
    await host.click(/Начать, играют/);
    await wait(3500);
    for (let i = 0; i < 12; i++) {
      for (const c of [host, fox]) {
        const word = c.find("[data-testid=tree-word]");
        if (word) await c.fill(word, 'input[aria-label="Печатай слово сюда"]');
      }
      await wait(250);
    }
    await wait(6000);
    for (const c of [host, fox]) {
      expect(c.text()).toContain("Ёлка наряжена!");
      expect(c.text()).toContain("Вместе: 24 игрушки");
    }
  });

  it("код на странице «Игры» открывает нужную игру", async () => {
    const { host } = await room();
    sessionStorage.clear();
    const bee = await open("Ёжик", "/games");
    expect(bee.text()).toContain("Введи код");
    await bee.fill("1000", 'input[inputmode="numeric"]');
    await bee.click("Войти");
    await wait(4000);
    expect(bee.text()).toContain("Комнаты 1000 нет");
    await bee.fill(host.room(), 'input[inputmode="numeric"]');
    await bee.click("Войти");
    await wait(1500);
    expect(bee.text()).toContain(`Ты в комнате ${host.room()}`);
    expect(host.text()).toContain("Ёжик");
  });
});

describe("обновили страницу посреди игры", () => {
  const toys = () =>
    (JSON.parse(localStorage.getItem("bindlab-progress-v3")!) as { state: { gameStats: { treeToys: number; treesDone: number } } })
      .state.gameStats;

  it("ёлка одному: игрушки и время на месте, а на итогах второй раз не считаются", async () => {
    const url = "/games?game=tree";
    let me = await open("Сова", url);
    await me.click("Играть одному");
    await wait(3000);
    const hang = async (times: number) => {
      for (let i = 0; i < times; i++) await me.fill(me.find("[data-testid=tree-word]"), 'input[aria-label="Печатай слово сюда"]');
      await wait(250);
    };
    await hang(4);
    const clock = () => {
      const [min, sec] = me.find("[role=timer]").split(":").map(Number);
      return min * 60 + sec;
    };
    const before = clock();
    me = await refresh(me, "Сова", url);
    expect(me.text()).toContain("Твоих игрушек: 4");
    expect(before - clock()).toBeLessThanOrEqual(2);
    expect(clock()).toBeLessThanOrEqual(before);
    await hang(8);
    expect(me.text()).toContain("Ёлка наряжена!");
    me = await refresh(me, "Сова", url);
    expect(me.text()).toContain("Ёлка наряжена!");
    expect(toys()).toMatchObject({ treeToys: 12, treesDone: 1 });
    // Вышли сами: дальше игра начинается с начала
    await me.click("Другая игра");
    expect(me.text()).toContain("Введи код");
    expect(sessionStorage.getItem(KEPT)).toBeNull();
  });

  it("гонка с ботом продолжается с того же слова", async () => {
    const url = "/games?game=race";
    let me = await open("Сова", url);
    await me.click("Против бота");
    await me.click(/Начать гонку/);
    await wait(2500);
    for (let i = 0; i < 3; i++) await me.fill(`${me.firstWord().trim()} `, "input[type=text]");
    await wait(250);
    const word = me.firstWord();
    expect(me.text()).toContain("3 из 15");
    me = await refresh(me, "Сова", url);
    expect(me.text()).toContain("3 из 15");
    expect(me.firstWord()).toBe(word);
  });

  it("цепочка с ботом: та же буква и те же игроки", async () => {
    const url = "/games?game=chain";
    let me = await open("Сова", url);
    await me.click("Против бота");
    await me.click("Начать игру");
    await wait(6000);
    const letter = me.text().match(/Слово на букву([А-Я])/)?.[1];
    me = await refresh(me, "Сова", url);
    expect(me.text()).toContain("Бот-словесник");
    expect(me.text().match(/Слово на букву([А-Я])/)?.[1]).toBe(letter);
  });

  it("падающие слова ждут на паузе", async () => {
    const url = "/games?game=fall";
    let me = await open("Сова", url);
    await me.click("Играть");
    await wait(2000);
    me = await refresh(me, "Сова", url);
    expect(me.text()).toContain("Играть дальше");
    me = await refresh(me, "Сова", url);
    expect(me.text()).toContain("Играть дальше");
  });

  it.each(["race", "class"] as const)("комната %s: ведущий один, рассказать об игре некому", async (game) => {
    stubLocks();
    const host = await open("Сова", `/games?game=${PAGE[game]}`);
    await host.click(CREATE[game]);
    await wait(1500);
    await host.click(game === "race" ? new RegExp(START) : /Начать, играют/);
    await wait(4000);
    const shown = game === "race" ? "Печатай текст" : "Тут ошибка";
    expect(host.text()).toContain(shown);
    const back = await refresh(host, "Сова", `/games?game=${game}&room=${host.room()}`);
    await wait(1500);
    expect(back.text()).toContain(shown);
  });

  it("игра, с которой страница не открывается, не держит вкладку вечно", async () => {
    const saved = JSON.stringify({ place: "race", at: Date.now(), tries: 3, data: { config: null } });
    sessionStorage.setItem(KEPT, saved);
    const me = await open("Сова", "/games?game=race");
    expect(me.text()).toContain("Как тебя зовут?");
  });
});
