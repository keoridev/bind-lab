import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bookmark,
  History,
  MoreVertical,
  Plus,
  RotateCw,
  Search,
  Shield,
  Star,
  X,
  Link2,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import type { VirtualModifiers } from "@/entities/session";
import { cn, hasCyrillic, matchesIgnoringLayout, ruToLatin } from "@/shared/lib";
import { applyZoom, zoomStepForCode } from "../lib/zoom";
import { BrowserStartPage } from "./BrowserStartPage";
import { HighlightText } from "./HighlightText";
import {
  type BrowserTab,
  type QuickAccessTile,
} from "../model/startPage";

/** id вкладки, которую открывает Ctrl + клик в уровне br13 */
const BACKGROUND_TAB_ID = 77;

interface BrowserSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  virtualModifiers: VirtualModifiers;
  onStartTimer: () => void;
  onSolved: () => void;
  onContextMenuBlocked: (e: React.MouseEvent) => void;
}


export function BrowserSimulator({
  level,
  isSolved,
  virtualModifiers,
  onStartTimer,
  onSolved,
  onContextMenuBlocked,
}: BrowserSimulatorProps) {
  const [tabs, setTabs] = useState<BrowserTab[]>([]);
  const [activeTabId, setActiveTabId] = useState<number | null>(null);
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [incognitoOpen, setIncognitoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [startSearchQuery, setStartSearchQuery] = useState("");
  const [zoom, setZoom] = useState(100);
  const [linkHint, setLinkHint] = useState(false);

  const urlRef = useRef<HTMLInputElement | null>(null);
  const findRef = useRef<HTMLInputElement | null>(null);

  const checkSolved = useCallback(
    (snapshot: {
      tabs: BrowserTab[];
      activeTabId: number | null;
      bookmarks: string[];
      findOpen: boolean;
      findQuery: string;
      reloadCount: number;
      historyOpen: boolean;
      incognitoOpen: boolean;
      zoom?: number;
      zoomReset?: boolean;
    }) => {
      if (isSolved) return;
      let passed = false;

      switch (level.id) {
        case "br1":
          passed = snapshot.tabs.length >= 2;
          break;
        case "br2": {
          const t = snapshot.tabs.find((x) => x.id === snapshot.activeTabId);
          passed = Boolean(t && t.url.includes("docs.dev"));
          break;
        }
        case "br3":
          passed =
            snapshot.findOpen && matchesIgnoringLayout(snapshot.findQuery, "API");
          break;
        case "br4":
          passed = snapshot.bookmarks.length >= 1;
          break;
        case "br5":
          passed =
            snapshot.tabs.length === 1 && snapshot.tabs[0].id === 1;
          break;
        case "br6":
          passed = snapshot.tabs.some((t) => t.id === 99);
          break;
        case "br7":
          passed = snapshot.activeTabId === 2;
          break;
        case "br8":
          passed = snapshot.reloadCount >= 1;
          break;
        case "br9":
          passed = snapshot.historyOpen;
          break;
        case "br10":
          passed = snapshot.incognitoOpen;
          break;
        case "br11":
          passed = (snapshot.zoom ?? 100) > 100;
          break;
        case "br12":
          passed = snapshot.zoomReset === true && snapshot.zoom === 100;
          break;
        case "br13":
          passed =
            snapshot.tabs.some((t) => t.id === BACKGROUND_TAB_ID) &&
            snapshot.activeTabId === 1;
          break;
      }

      if (passed) onSolved();
    },
    [isSolved, level.id, onSolved]
  );

  // Инициализация уровня Браузера
  useEffect(() => {
    setClosedTabs([]);
    setBookmarks([]);
    setFindOpen(false);
    setFindQuery("");
    setReloadCount(0);
    setHistoryOpen(false);
    setIncognitoOpen(false);
    setMenuOpen(false);
    setZoom(level.id === "br12" ? 150 : 100);
    setLinkHint(false);

    let initTabs: BrowserTab[] = [];
    let initActive = 1;
    let initClosed: BrowserTab[] = [];

    switch (level.id) {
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

    setTabs(initTabs);
    setActiveTabId(initActive);
    setClosedTabs(initClosed);
    const active = initTabs.find((t) => t.id === initActive);
    setUrlInput(active?.url ?? "");
  }, [level.id]);

  useEffect(() => {
    const active = tabs.find((t) => t.id === activeTabId);
    setUrlInput(active?.url ?? "");
  }, [tabs, activeTabId]);

  const openNewTab = useCallback(() => {
    onStartTimer();
    const id = Date.now();
    const nextTabs: BrowserTab[] = [
      ...tabs,
      {
        id,
        title: "Новая вкладка",
        url: "",
        heading: "Новая вкладка открыта",
        paragraphs: ["Отлично! Новая вкладка создана."],
      },
    ];
    setTabs(nextTabs);
    setActiveTabId(id);
    checkSolved({
      tabs: nextTabs,
      activeTabId: id,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
    });
  }, [
    tabs,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const closeTabById = useCallback(
    (tabId: number) => {
      onStartTimer();
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx === -1) return;
      const removed = tabs[idx];
      const nextTabs = tabs.filter((_, i) => i !== idx);
      const nextActive =
        tabId === activeTabId
          ? nextTabs.length
            ? nextTabs[Math.max(0, idx - 1)].id
            : null
          : activeTabId;
      setClosedTabs((c) => [...c, removed]);
      setTabs(nextTabs);
      setActiveTabId(nextActive);
      checkSolved({
        tabs: nextTabs,
        activeTabId: nextActive,
        bookmarks,
        findOpen,
        findQuery,
        reloadCount,
        historyOpen,
        incognitoOpen,
      });
    },
    [
      tabs,
      activeTabId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
      onStartTimer,
      checkSolved,
    ]
  );

  const reloadActiveTab = useCallback(() => {
    onStartTimer();
    const nextReload = reloadCount + 1;
    setReloadCount(nextReload);
    const nextTabs = tabs.map((t) =>
      t.id === activeTabId
        ? {
            ...t,
            heading: "Лента новостей (Обновлено)",
            paragraphs: ["Страница успешно перезагружена."],
          }
        : t
    );
    setTabs(nextTabs);
    checkSolved({
      tabs: nextTabs,
      activeTabId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount: nextReload,
      historyOpen,
      incognitoOpen,
    });
  }, [
    tabs,
    activeTabId,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const addBookmark = useCallback(() => {
    onStartTimer();
    const active = tabs.find((t) => t.id === activeTabId);
    if (!active) return;
    const label = active.title || active.url || "Страница";
    const nextBookmarks = bookmarks.includes(label)
      ? bookmarks
      : [...bookmarks, label];
    setBookmarks(nextBookmarks);
    checkSolved({
      tabs,
      activeTabId,
      bookmarks: nextBookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
    });
  }, [
    tabs,
    activeTabId,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const openHistoryView = useCallback(() => {
    onStartTimer();
    setMenuOpen(false);
    setHistoryOpen(true);
    const nextTabs = tabs.map((t) =>
      t.id === activeTabId
        ? {
            ...t,
            heading: "История посещений",
            paragraphs: [
              "1. docs.dev — 5 минут назад",
              "2. edu.local — сегодня",
            ],
          }
        : t
    );
    setTabs(nextTabs);
    checkSolved({
      tabs: nextTabs,
      activeTabId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen: true,
      incognitoOpen,
    });
  }, [
    tabs,
    activeTabId,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    incognitoOpen,
    onStartTimer,
    checkSolved,
  ]);

  const openIncognitoTab = useCallback(() => {
    onStartTimer();
    setMenuOpen(false);
    const id = Date.now();
    const nextTabs: BrowserTab[] = [
      ...tabs,
      {
        id,
        title: "Инкогнито",
        url: "incognito://new",
        heading: "Окно Инкогнито",
        paragraphs: ["История и cookie в этом режиме не сохраняются."],
      },
    ];
    setIncognitoOpen(true);
    setTabs(nextTabs);
    setActiveTabId(id);
    checkSolved({
      tabs: nextTabs,
      activeTabId: id,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen: true,
    });
  }, [
    tabs,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    onStartTimer,
    checkSolved,
  ]);

  // Горячие клавиши браузера (физические + виртуальные модификаторы)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || virtualModifiers.ctrl;
      const shift = e.shiftKey || virtualModifiers.shift;
      const alt = e.altKey || virtualModifiers.alt;
      const meta = e.metaKey || virtualModifiers.meta;
      const mod = ctrl || meta;
      const zoomKey = zoomStepForCode(e.code);

      // Масштаб настоящей страницы не трогаем никогда — даже после прохождения уровня
      if ((mod || alt) && zoomKey !== null) e.preventDefault();
      if (isSolved) return;

      if ((mod || alt) && !shift && e.code === "KeyT") {
        e.preventDefault();
        openNewTab();
        return;
      }

      if ((mod || alt) && shift && e.code === "KeyT") {
        e.preventDefault();
        onStartTimer();
        if (closedTabs.length === 0) return;
        const restored = closedTabs[closedTabs.length - 1];
        setClosedTabs((c) => c.slice(0, -1));
        const nextTabs = [...tabs, restored];
        setTabs(nextTabs);
        setActiveTabId(restored.id);
        checkSolved({
          tabs: nextTabs,
          activeTabId: restored.id,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen,
          incognitoOpen,
        });
        return;
      }

      if ((mod || alt) && e.code === "KeyW") {
        e.preventDefault();
        if (activeTabId !== null) {
          closeTabById(activeTabId);
        }
        return;
      }

      if ((mod && e.code === "KeyL") || (alt && e.code === "KeyD")) {
        e.preventDefault();
        onStartTimer();
        requestAnimationFrame(() => {
          urlRef.current?.focus();
          urlRef.current?.select();
        });
        return;
      }

      if (mod && e.code === "KeyF") {
        e.preventDefault();
        onStartTimer();
        setFindOpen(true);
        requestAnimationFrame(() => findRef.current?.focus());
        return;
      }

      if (mod && e.code === "KeyD") {
        e.preventDefault();
        addBookmark();
        return;
      }

      if (
        (ctrl && e.code === "Tab") ||
        (alt && e.code === "Tab") ||
        (alt && e.code === "ArrowRight")
      ) {
        e.preventDefault();
        onStartTimer();
        if (tabs.length > 1) {
          const cur = tabs.findIndex((t) => t.id === activeTabId);
          const nextId = tabs[(cur + 1) % tabs.length].id;
          setActiveTabId(nextId);
          checkSolved({
            tabs,
            activeTabId: nextId,
            bookmarks,
            findOpen,
            findQuery,
            reloadCount,
            historyOpen,
            incognitoOpen,
          });
        }
        return;
      }

      if ((mod || alt) && zoomKey !== null) {
        onStartTimer();
        const { zoom: nextZoom, reset } = applyZoom(zoom, zoomKey);
        setZoom(nextZoom);
        checkSolved({
          tabs,
          activeTabId,
          bookmarks,
          findOpen,
          findQuery,
          reloadCount,
          historyOpen,
          incognitoOpen,
          zoom: nextZoom,
          zoomReset: reset,
        });
        return;
      }

      if ((mod && e.code === "KeyR") || e.code === "F5") {
        e.preventDefault();
        reloadActiveTab();
        return;
      }

      if (mod && e.code === "KeyH") {
        e.preventDefault();
        openHistoryView();
        return;
      }

      if ((mod || alt) && shift && e.code === "KeyN") {
        e.preventDefault();
        openIncognitoTab();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    isSolved,
    virtualModifiers,
    tabs,
    activeTabId,
    closedTabs,
    bookmarks,
    findOpen,
    findQuery,
    reloadCount,
    historyOpen,
    incognitoOpen,
    zoom,
    onStartTimer,
    openNewTab,
    closeTabById,
    addBookmark,
    reloadActiveTab,
    openHistoryView,
    openIncognitoTab,
    checkSolved,
  ]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null;

  const handleArticleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    link: NonNullable<BrowserTab["link"]>
  ) => {
    e.preventDefault();
    if (isSolved) return;
    onStartTimer();
    const withCtrl = e.ctrlKey || e.metaKey || virtualModifiers.ctrl;
    if (!withCtrl) {
      setLinkHint(true);
      return;
    }
    setLinkHint(false);
    if (tabs.some((t) => t.id === BACKGROUND_TAB_ID)) return;
    const nextTabs: BrowserTab[] = [
      ...tabs,
      {
        id: BACKGROUND_TAB_ID,
        title: link.title,
        url: link.url,
        heading: link.label,
        paragraphs: ["Тираннозавр жил около 66 миллионов лет назад и был длиной с автобус."],
      },
    ];
    setTabs(nextTabs);
    checkSolved({
      tabs: nextTabs,
      activeTabId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
    });
  };

  // Забыли переключить раскладку: «ФЗШ» ищем как «API»
  const effectiveFindQuery =
    hasCyrillic(findQuery) && activeTab &&
    ![activeTab.heading, ...activeTab.paragraphs].join(" ").toLowerCase().includes(findQuery.trim().toLowerCase())
      ? ruToLatin(findQuery)
      : findQuery;
  const findConverted = effectiveFindQuery !== findQuery;

  const findMatchesCount = (() => {
    if (!findOpen || !effectiveFindQuery.trim() || !activeTab) return 0;
    const escaped = effectiveFindQuery
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const fullText = [activeTab.heading, ...activeTab.paragraphs].join(" ");
    const matches = fullText.match(new RegExp(escaped, "gi"));
    return matches ? matches.length : 0;
  })();

  const handleStartSearch = (q: string) => {
    if (!activeTab) return;
    onStartTimer();
    const nextUrl = q.includes(".")
      ? q.startsWith("http")
        ? q
        : `https://${q}`
      : `https://search.local/?q=${encodeURIComponent(q)}`;
    const nextTabs = tabs.map((t) =>
      t.id === activeTab.id
        ? {
            ...t,
            title: q,
            url: nextUrl,
            heading: `Результаты по запросу: ${q}`,
            paragraphs: [
              `Открыт адрес ${nextUrl}. Используй Ctrl + L для быстрого перехода в адресную строку.`,
            ],
          }
        : t
    );
    setStartSearchQuery("");
    setTabs(nextTabs);
    checkSolved({
      tabs: nextTabs,
      activeTabId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
    });
  };

  const handleOpenTile = (tile: QuickAccessTile) => {
    onStartTimer();
    const newId = Date.now();
    const nextTabs: BrowserTab[] = [
      ...tabs,
      {
        id: newId,
        title: tile.title,
        url: tile.url,
        heading: tile.title,
        paragraphs: [
          tile.summary,
          `Домен: ${tile.domain}. Нажмите Ctrl + D, чтобы добавить эту страницу в закладки.`,
        ],
      },
    ];
    setTabs(nextTabs);
    setActiveTabId(newId);
    checkSolved({
      tabs: nextTabs,
      activeTabId: newId,
      bookmarks,
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
    });
  };

  return (
    <section className="flex flex-col overflow-hidden rounded-[14px] border border-border-subtle bg-bg-card shadow-card">
      {/* Панель вкладок с кнопкой + и крестиком × */}
      <div className="flex flex-wrap items-center gap-1 border-b border-border-subtle bg-bg-elevated px-3 pt-2">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => {
                setActiveTabId(tab.id);
                checkSolved({
                  tabs,
                  activeTabId: tab.id,
                  bookmarks,
                  findOpen,
                  findQuery,
                  reloadCount,
                  historyOpen,
                  incognitoOpen,
                });
              }}
              className={cn(
                "group flex cursor-pointer items-center gap-2 rounded-t-lg border border-b-0 px-3 py-1.5 text-xs font-medium transition-colors",
                isActive
                  ? "border-border-subtle bg-bg-card text-text-primary"
                  : "border-transparent bg-transparent text-text-secondary hover:text-text-primary"
              )}
            >
              <span>{tab.title}</span>
              <button
                type="button"
                aria-label={`Закрыть вкладку ${tab.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  closeTabById(tab.id);
                }}
                className="rounded p-0.5 text-text-muted hover:bg-text-primary/10 hover:text-text-primary"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={openNewTab}
          title="Новая вкладка (Ctrl + T)"
          aria-label="Новая вкладка"
          className="mb-1 ml-1 flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:bg-text-primary/10 hover:text-text-primary"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Навигационная панель */}
      <div className="relative flex flex-wrap items-center gap-2 border-b border-border-subtle bg-bg-card px-3.5 py-2">
        <button
          type="button"
          onClick={reloadActiveTab}
          title="Обновить (F5 / Ctrl+R)"
          aria-label="Обновить (F5 / Ctrl+R)"
          className="flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>

        <form
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            onStartTimer();
            const raw = urlInput.trim();
            const fullUrl = raw.startsWith("http") ? raw : `https://${raw}`;
            const nextTabs = tabs.map((t) =>
              t.id === activeTabId
                ? {
                    ...t,
                    url: fullUrl,
                    title: raw || "Страница",
                    heading: `Загружен сайт: ${fullUrl}`,
                    paragraphs: [
                      "Страница успешно открыта через адресную строку.",
                    ],
                  }
                : t
            );
            setTabs(nextTabs);
            checkSolved({
              tabs: nextTabs,
              activeTabId,
              bookmarks,
              findOpen,
              findQuery,
              reloadCount,
              historyOpen,
              incognitoOpen,
            });
          }}
        >
          <input
            ref={urlRef}
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Введите адрес сайта..."
            className="h-8 w-full rounded-md border border-border-subtle bg-bg-primary pl-3 pr-8 font-mono text-xs text-text-primary outline-none focus:border-accent"
          />
          {zoom !== 100 && (
            <span
              title="Масштаб страницы (Ctrl + 0 — вернуть 100%)"
              className="absolute right-8 top-1/2 -translate-y-1/2 rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-accent-soft"
            >
              {zoom}%
            </span>
          )}
          <button
            type="button"
            onClick={addBookmark}
            title="В закладки (Ctrl+D)"
            aria-label="Добавить в закладки"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-text-secondary hover:text-warning"
          >
            <Star
              className={cn(
                "h-3.5 w-3.5",
                bookmarks.length > 0 && "fill-warning text-warning"
              )}
            />
          </button>
        </form>

        {/* Кнопка меню ⋮ */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            title="Меню браузера"
            aria-label="Меню браузера"
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface-hover text-text-primary hover:border-border-strong"
          >
            <MoreVertical className="h-3.5 w-3.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-9 z-30 flex w-56 flex-col overflow-hidden rounded-lg border border-border-strong bg-surface-hover p-1 shadow-xl">
              <button
                type="button"
                onClick={openIncognitoTab}
                className="flex items-center gap-2 rounded px-3 py-2 text-left text-xs text-text-primary hover:bg-accent/25"
              >
                <Shield className="h-3.5 w-3.5 text-accent-soft" />
                <span>Новое окно инкогнито</span>
              </button>
              <button
                type="button"
                onClick={openHistoryView}
                className="flex items-center gap-2 rounded px-3 py-2 text-left text-xs text-text-primary hover:bg-accent/25"
              >
                <History className="h-3.5 w-3.5 text-success" />
                <span>История</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Панель закладок */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-border-subtle bg-bg-elevated px-3.5 py-1.5 text-xs text-text-secondary">
        <Bookmark className="h-3.5 w-3.5 text-text-muted" />
        <span className="mr-1 text-[11px]">Закладки:</span>
        {bookmarks.length === 0 ? (
          <span className="rounded border border-dashed border-border-subtle px-2 py-0.5 font-mono text-[11px] text-text-muted">
            нажми звёздочку или Ctrl + D
          </span>
        ) : (
          bookmarks.map((bm) => (
            <span
              key={bm}
              className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent-faint"
            >
              <Star className="h-2.5 w-2.5 fill-warning text-warning" />
              {bm}
            </span>
          ))
        )}
      </div>

      {/* Поиск по странице */}
      {findOpen && (
        <div className="flex items-center gap-2 border-b border-border-subtle bg-bg-elevated px-3.5 py-2">
          <Search className="h-4 w-4 text-text-secondary" />
          <input
            ref={findRef}
            type="text"
            value={findQuery}
            onChange={(e) => {
              onStartTimer();
              const val = e.target.value;
              setFindQuery(val);
              checkSolved({
                tabs,
                activeTabId,
                bookmarks,
                findOpen,
                findQuery: val,
                reloadCount,
                historyOpen,
                incognitoOpen,
              });
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                setFindOpen(false);
              }
            }}
            placeholder="Что найти на странице? Esc — закрыть"
            className="h-8 flex-1 rounded-md border border-border-strong bg-bg-primary px-2.5 font-mono text-xs text-text-primary outline-none focus:border-accent"
          />
          <span className="font-mono text-[11.5px] text-text-secondary">
            {findMatchesCount} совп.
          </span>
        </div>
      )}
      {findOpen && findConverted && (
        <p className="border-b border-border-subtle bg-warning/10 px-3.5 py-1.5 text-xs text-warning">
          Включена русская раскладка — ищу «{ruToLatin(findQuery.trim())}». Переключить: Alt + Shift.
        </p>
      )}

      {/* Содержимое страницы */}
      <div
        onContextMenu={onContextMenuBlocked}
        className="min-h-[280px] bg-bg-elevated p-5 text-sm leading-relaxed text-text-primary"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 50% at 50% 0%, color-mix(in oklab, var(--bl-accent) 12%, transparent), transparent 70%)",
        }}
      >
        {activeTab ? (
          activeTab.url === "https://start.local" || activeTab.url === "" ? (
            <div style={{ zoom: zoom / 100 }}>
            <BrowserStartPage
              searchQuery={startSearchQuery}
              highlightQuery={findOpen ? effectiveFindQuery : ""}
              onSearchQueryChange={setStartSearchQuery}
              onSearchSubmit={handleStartSearch}
              onOpenTile={handleOpenTile}
            />
            </div>
          ) : (
            <div
              style={{ zoom: zoom / 100 }}
              className="mx-auto max-w-3xl space-y-3 rounded-xl bg-bg-elevated/90 p-5"
            >
              <div className="font-mono text-[11px] text-accent-soft">
                {activeTab.url}
              </div>
              <h3 className="text-base font-semibold text-text-primary">
                <HighlightText
                  text={activeTab.heading}
                  query={findOpen ? effectiveFindQuery : ""}
                />
              </h3>
              {activeTab.paragraphs.map((p, idx) => (
                <p key={idx} className="text-sm text-text-secondary">
                  <HighlightText text={p} query={findOpen ? effectiveFindQuery : ""} />
                </p>
              ))}
              {activeTab.link && (
                <div className="space-y-1.5">
                  <a
                    href={activeTab.link.url}
                    onClick={(e) => handleArticleLinkClick(e, activeTab.link!)}
                    onAuxClick={(e) => e.preventDefault()}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-accent-soft underline underline-offset-2 hover:text-accent"
                  >
                    <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {activeTab.link.label}
                  </a>
                  {linkHint && (
                    <p className="rounded-md bg-warning/15 px-2.5 py-1.5 text-xs text-warning">
                      Обычный клик открыл бы ссылку вместо статьи. Зажмите Ctrl и кликните по ссылке.
                    </p>
                  )}
                </div>
              )}
            </div>
          )
        ) : (
          <p className="text-center text-text-secondary">
            Все вкладки закрыты. Нажмите Ctrl + T или значок + выше.
          </p>
        )}
      </div>
    </section>
  );
}
