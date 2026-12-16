import { matchesIgnoringLayout } from "@/shared/lib";
import type { BrowserTab } from "./startPage";

/** id вкладки, которую открывает Ctrl + клик в уровне br13 */
export const BACKGROUND_TAB_ID = 77;

/** Всё, по чему проверяется выполнение уровня. */
export interface BrowserSnapshot {
  tabs: BrowserTab[];
  activeTabId: number | null;
  bookmarks: string[];
  findOpen: boolean;
  findQuery: string;
  reloadCount: number;
  historyOpen: boolean;
  incognitoOpen: boolean;
  zoom: number;
  zoomReset: boolean;
}

/** Начальные вкладки уровня. */
export function buildInitialState(levelId: string): {
  tabs: BrowserTab[];
  active: number;
  closed: BrowserTab[];
} {
  let initTabs: BrowserTab[] = [];
  let initActive = 1;
  let initClosed: BrowserTab[] = [];

  switch (levelId) {
    case "br1":
      initTabs = [
        {
          id: 1,
          title: "Стартовая",
          url: "https://start.local",
          heading: "Главная страница",
          paragraphs: [
            "Откройте новую вкладку комбинацией Ctrl + T, кнопкой Ctrl на экране или значком +.",
          ],
        },
      ];
      break;
    case "br2":
      initTabs = [
        {
          id: 1,
          title: "Новая вкладка",
          url: "",
          heading: "Новая вкладка",
          paragraphs: ["Нажмите Ctrl + L, введите docs.dev и нажмите Enter."],
        },
      ];
      break;
    case "br3":
      initTabs = [
        {
          id: 1,
          title: "Документация docs.dev",
          url: "https://docs.dev/guide",
          heading: "Руководство разработчика",
          paragraphs: [
            "Веб-приложения используют клавиатурные события DOM для ускорения навигации.",
            "Для системного перехвата клавиш в полноэкранном режиме используется Keyboard Lock API.",
          ],
        },
      ];
      break;
    case "br4":
      initTabs = [
        {
          id: 1,
          title: "Документация docs.dev",
          url: "https://docs.dev",
          heading: "Полезный справочник",
          paragraphs: [
            "Нажмите Ctrl + D или звёздочку в адресной строке, чтобы добавить страницу в закладки.",
          ],
        },
      ];
      break;
    case "br5":
      initTabs = [
        {
          id: 1,
          title: "Учебный портал",
          url: "https://edu.local",
          heading: "Учебный портал",
          paragraphs: ["Основная вкладка с уроком."],
        },
        {
          id: 2,
          title: "Реклама (Закрой меня)",
          url: "https://ads.local",
          heading: "Лишняя вкладка",
          paragraphs: [
            "Нажмите Ctrl + W (или крестик × на вкладке), чтобы закрыть эту вкладку.",
          ],
        },
      ];
      initActive = 2;
      break;
    case "br6":
      initTabs = [
        {
          id: 1,
          title: "Стартовая",
          url: "https://start.local",
          heading: "Стартовая",
          paragraphs: [
            "Нажмите Ctrl + Shift + T (или Alt + Shift + T), чтобы вернуть закрытую вкладку.",
          ],
        },
      ];
      initClosed = [
        {
          id: 99,
          title: "Конспект урока",
          url: "https://notes.edu",
          heading: "Конспект урока",
          paragraphs: ["Вкладка успешно восстановлена."],
        },
      ];
      break;
    case "br7":
      initTabs = [
        {
          id: 1,
          title: "Поиск",
          url: "https://search.local",
          heading: "Поиск",
          paragraphs: ["Переключитесь на вкладку «Видеоурок»."],
        },
        {
          id: 2,
          title: "Видеоурок",
          url: "https://video.edu",
          heading: "Видеоурок",
          paragraphs: ["Вы на нужной вкладке."],
        },
      ];
      break;
    case "br8":
      initTabs = [
        {
          id: 1,
          title: "Лента новостей",
          url: "https://news.local",
          heading: "Лента новостей",
          paragraphs: ["Нажмите Ctrl + R, F5 или кнопку обновления."],
        },
      ];
      break;
    case "br9":
      initTabs = [
        {
          id: 1,
          title: "Стартовая",
          url: "https://start.local",
          heading: "Стартовая",
          paragraphs: ["Нажмите Ctrl + H или откройте «История» в меню."],
        },
      ];
      break;
    case "br10":
      initTabs = [
        {
          id: 1,
          title: "Обычная вкладка",
          url: "https://start.local",
          heading: "Обычный режим",
          paragraphs: [
            "Нажмите Ctrl + Shift + N или выберите «Новое окно инкогнито» в меню.",
          ],
        },
      ];
      break;
    case "br11":
    case "br12":
      initTabs = [
        {
          id: 1,
          title: "Солнечная система",
          url: "https://school.local/planets",
          heading: "Планеты Солнечной системы",
          paragraphs: [
            "Меркурий, Венера, Земля, Марс, Юпитер, Сатурн, Уран и Нептун вращаются вокруг Солнца.",
            "Юпитер — самая большая планета: внутри него поместилось бы больше тысячи Земель.",
          ],
        },
      ];
      break;
    case "br13":
      initTabs = [
        {
          id: 1,
          title: "Доклад: динозавры",
          url: "https://school.local/dinos",
          heading: "Динозавры: материалы для доклада",
          paragraphs: [
            "Динозавры жили на Земле более 160 миллионов лет.",
            "Подробнее о самом крупном хищнике читайте по ссылке ниже — но не закрывайте эту статью!",
          ],
          link: {
            label: "Тираннозавр: факты и картинки",
            title: "Тираннозавр",
            url: "https://school.local/dinos/t-rex",
          },
        },
      ];
      break;
  }
  return { tabs: initTabs, active: initActive, closed: initClosed };
}

/** Выполнено ли задание уровня. */
export function isBrowserLevelSolved(levelId: string, s: BrowserSnapshot): boolean {
  switch (levelId) {
    case "br1":
      return s.tabs.length >= 2;
    case "br2":
      return Boolean(s.tabs.find((t) => t.id === s.activeTabId)?.url.includes("docs.dev"));
    case "br3":
      return s.findOpen && matchesIgnoringLayout(s.findQuery, "API");
    case "br4":
      return s.bookmarks.length >= 1;
    case "br5":
      return s.tabs.length === 1 && s.tabs[0].id === 1;
    case "br6":
      return s.tabs.some((t) => t.id === 99);
    case "br7":
      return s.activeTabId === 2;
    case "br8":
      return s.reloadCount >= 1;
    case "br9":
      return s.historyOpen;
    case "br10":
      return s.incognitoOpen;
    case "br11":
      return s.zoom > 100;
    case "br12":
      return s.zoomReset && s.zoom === 100;
    case "br13":
      return s.tabs.some((t) => t.id === BACKGROUND_TAB_ID) && s.activeTabId === 1;
    default:
      return false;
  }
}

/** Сочетание, которое настоящий браузер не отдаёт странице, и чем его заменить в тренажёре. */
export interface ReservedCombo {
  combo: string;
  alternative: string;
}

/**
 * Chrome, Edge и Firefox обрабатывают эти сочетания сами, до страницы: Ctrl + T откроет
 * настоящую вкладку, а Ctrl + W закроет тренажёр. Остальные (Ctrl + L, F, D, H, R, +, 0)
 * страница перехватывает без проблем.
 */
const RESERVED: Record<string, ReservedCombo> = {
  "ctrl+KeyT": { combo: "Ctrl + T", alternative: "Alt + T" },
  "ctrl+KeyW": { combo: "Ctrl + W", alternative: "Alt + W" },
  "ctrl+shift+KeyT": { combo: "Ctrl + Shift + T", alternative: "Alt + Shift + T" },
  "ctrl+Tab": { combo: "Ctrl + Tab", alternative: "Alt + →" },
  "ctrl+shift+KeyN": { combo: "Ctrl + Shift + N", alternative: "Alt + Shift + N" },
};

export function reservedComboFor(keys: readonly { id: string; isText?: boolean }[]): ReservedCombo | null {
  const ids = keys.filter((k) => !k.isText).map((k) => k.id);
  return RESERVED[ids.join("+")] ?? null;
}
