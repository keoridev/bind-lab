import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Lock,
  MoreVertical,
  RotateCw,
  Search,
  Star,
  VenetianMask,
} from "lucide-react";
import type { TopicLevel } from "@/entities/level";
import type { VirtualModifiers } from "@/entities/session";
import { useSystemKeyboardStore } from "@/features/system-keyboard";
import { cn, hasCyrillic, ruToLatin } from "@/shared/lib";
import { applyZoom, zoomStepForCode } from "../lib/zoom";
import {
  BACKGROUND_TAB_ID,
  buildInitialState,
  isBrowserLevelSolved,
  reservedComboFor,
  type BrowserSnapshot,
} from "../model/browserModel";
import {
  displayUrl,
  faviconFor,
  HISTORY_URL,
  INCOGNITO_URL,
  START_URL,
} from "../model/favicon";
import type { BrowserTab, QuickAccessTile } from "../model/startPage";
import { BrowserKeyHelper } from "./BrowserKeyHelper";
import { BrowserMenu } from "./BrowserMenu";
import { BrowserStartPage } from "./BrowserStartPage";
import { FindBar } from "./FindBar";
import { PageView } from "./PageView";
import { TabStrip } from "./TabStrip";

interface BrowserSimulatorProps {
  level: TopicLevel;
  isSolved: boolean;
  virtualModifiers: VirtualModifiers;
  onToggleVirtualCtrl: () => void;
  onStartTimer: () => void;
  onSolved: () => void;
  onContextMenuBlocked: (e: React.MouseEvent) => void;
}

interface BookmarkItem {
  title: string;
  url: string;
}

const PAST_HISTORY = [
  { title: "Документация docs.dev", url: "https://docs.dev", time: "18:42" },
  { title: "Учебный портал", url: "https://edu.local", time: "17:15" },
  { title: "Видеоурок", url: "https://video.edu", time: "16:03" },
];

const isStartPage = (url: string) => url === "" || url === START_URL;

const TOOL_BUTTON =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-text-primary/10 hover:text-text-primary disabled:pointer-events-none disabled:opacity-35";

export function BrowserSimulator({
  level,
  isSolved,
  virtualModifiers,
  onToggleVirtualCtrl,
  onStartTimer,
  onSolved,
  onContextMenuBlocked,
}: BrowserSimulatorProps) {
  const [init] = useState(() => buildInitialState(level.id));
  const [tabs, setTabs] = useState<BrowserTab[]>(init.tabs);
  const [activeTabId, setActiveTabId] = useState<number | null>(init.active);
  const [closedTabs, setClosedTabs] = useState<BrowserTab[]>(init.closed);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [reloading, setReloading] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [incognitoOpen, setIncognitoOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [startSearchQuery, setStartSearchQuery] = useState("");
  const [zoom, setZoom] = useState(level.id === "br12" ? 150 : 100);
  const [linkHint, setLinkHint] = useState(false);
  const [statusLine, setStatusLine] = useState("Браузер готов");
  const [statusDone, setStatusDone] = useState(false);

  const urlRef = useRef<HTMLInputElement | null>(null);
  const findRef = useRef<HTMLInputElement | null>(null);
  const pendingCtrlRef = useRef(false);

  const reserved = reservedComboFor(level.keys);
  const systemCapture = useSystemKeyboardStore((s) => s.status.enabled && s.status.hookActive);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0] ?? null;
  const urlForInput = (tab: BrowserTab | undefined) => (tab && !isStartPage(tab.url) ? tab.url : "");
  const [urlInput, setUrlInput] = useState(() => urlForInput(init.tabs.find((t) => t.id === init.active)));

  // Адресная строка следует за активной вкладкой (синхронизация во время рендера)
  const [syncedTabs, setSyncedTabs] = useState(tabs);
  const [syncedActiveId, setSyncedActiveId] = useState(activeTabId);
  if (syncedTabs !== tabs || syncedActiveId !== activeTabId) {
    setSyncedTabs(tabs);
    setSyncedActiveId(activeTabId);
    setUrlInput(urlForInput(tabs.find((t) => t.id === activeTabId)));
  }

  useEffect(() => {
    if (!reloading) return;
    const id = window.setTimeout(() => setReloading(false), 600);
    return () => window.clearTimeout(id);
  }, [reloading]);

  const report = (text: string, done = true) => {
    setStatusLine(text);
    setStatusDone(done);
  };

  /** Проверить задание по состоянию после действия. */
  const settle = (over: Partial<BrowserSnapshot>) => {
    if (isSolved) return;
    const snapshot: BrowserSnapshot = {
      tabs,
      activeTabId,
      bookmarks: bookmarks.map((b) => b.title),
      findOpen,
      findQuery,
      reloadCount,
      historyOpen,
      incognitoOpen,
      zoom,
      zoomReset: false,
      ...over,
    };
    if (isBrowserLevelSolved(level.id, snapshot)) onSolved();
  };

  const showTabs = (nextTabs: BrowserTab[], nextActive: number | null, extra: Partial<BrowserSnapshot> = {}) => {
    setTabs(nextTabs);
    setActiveTabId(nextActive);
    settle({ tabs: nextTabs, activeTabId: nextActive, ...extra });
  };

  const selectTab = (id: number) => {
    setActiveTabId(id);
    settle({ activeTabId: id });
  };

  const openTab = (tab: BrowserTab, extra: Partial<BrowserSnapshot> = {}) => {
    showTabs([...tabs, tab], tab.id, extra);
  };

  const openNewTab = () => {
    onStartTimer();
    openTab({ id: Date.now(), title: "Новая вкладка", url: "", heading: "Новая вкладка", paragraphs: [] });
    report("Открыта новая вкладка");
    requestAnimationFrame(() => urlRef.current?.focus());
  };

  const closeTab = (tabId: number) => {
    onStartTimer();
    const idx = tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;
    const removed = tabs[idx];
    const nextTabs = tabs.filter((_, i) => i !== idx);
    const nextActive =
      tabId === activeTabId ? (nextTabs[Math.max(0, idx - 1)]?.id ?? null) : activeTabId;
    setClosedTabs((c) => [...c, removed]);
    showTabs(nextTabs, nextActive);
    report(`Вкладка «${removed.title}» закрыта`);
  };

  const restoreTab = () => {
    onStartTimer();
    const restored = closedTabs[closedTabs.length - 1];
    if (!restored) {
      report("Закрытых вкладок нет", false);
      return;
    }
    setClosedTabs((c) => c.slice(0, -1));
    openTab(restored);
    report(`Вкладка «${restored.title}» восстановлена`);
  };

  const nextTab = () => {
    onStartTimer();
    if (tabs.length < 2) return;
    const cur = tabs.findIndex((t) => t.id === activeTabId);
    const next = tabs[(cur + 1) % tabs.length];
    selectTab(next.id);
    report(`Переключено на «${next.title}»`);
  };

  const focusAddress = () => {
    onStartTimer();
    requestAnimationFrame(() => {
      urlRef.current?.focus();
      urlRef.current?.select();
    });
    report("Адресная строка выделена — печатайте адрес", false);
  };

  const openFind = () => {
    onStartTimer();
    setFindOpen(true);
    settle({ findOpen: true });
    requestAnimationFrame(() => findRef.current?.focus());
  };

  const addBookmark = () => {
    onStartTimer();
    if (!activeTab) return;
    const item = { title: activeTab.title || displayUrl(activeTab.url) || "Страница", url: activeTab.url };
    const next = bookmarks.some((b) => b.title === item.title) ? bookmarks : [...bookmarks, item];
    setBookmarks(next);
    settle({ bookmarks: next.map((b) => b.title) });
    report(`«${item.title}» добавлена в закладки`);
  };

  const reload = () => {
    onStartTimer();
    const nextReload = reloadCount + 1;
    setReloadCount(nextReload);
    setReloading(true);
    const nextTabs = tabs.map((t) =>
      t.id === activeTabId && t.url.includes("news")
        ? { ...t, heading: "Лента новостей (обновлено)", paragraphs: ["Свежие новости загружены — страница обновлена."] }
        : t
    );
    setTabs(nextTabs);
    settle({ tabs: nextTabs, reloadCount: nextReload });
    report("Страница обновлена");
  };

  const openHistory = () => {
    onStartTimer();
    setHistoryOpen(true);
    const existing = tabs.find((t) => t.url === HISTORY_URL);
    if (existing) {
      setActiveTabId(existing.id);
      settle({ historyOpen: true, activeTabId: existing.id });
    } else {
      openTab(
        { id: Date.now(), title: "История", url: HISTORY_URL, heading: "История", paragraphs: [] },
        { historyOpen: true }
      );
    }
    report("Открыта история посещений");
  };

  const openIncognito = () => {
    onStartTimer();
    setIncognitoOpen(true);
    openTab(
      { id: Date.now(), title: "Инкогнито", url: INCOGNITO_URL, heading: "Инкогнито", paragraphs: [] },
      { incognitoOpen: true }
    );
    report("Открыто окно инкогнито");
  };

  const changeZoom = (step: number) => {
    onStartTimer();
    const { zoom: nextZoom, reset } = applyZoom(zoom, step);
    setZoom(nextZoom);
    settle({ zoom: nextZoom, zoomReset: reset });
    report(reset ? "Масштаб сброшен до 100%" : `Масштаб ${nextZoom}%`);
  };

  const navigateActive = (title: string, url: string, heading: string, paragraph: string) => {
    if (!activeTab) return;
    const nextTabs = tabs.map((t) =>
      t.id === activeTab.id ? { ...t, title, url, heading, paragraphs: [paragraph] } : t
    );
    setTabs(nextTabs);
    settle({ tabs: nextTabs });
    report(`Открыт сайт ${displayUrl(url)}`);
  };

  const submitAddress = () => {
    const raw = urlInput.trim();
    if (!raw) return;
    onStartTimer();
    if (!raw.includes(".") && !raw.startsWith("http")) {
      navigateActive(raw, `https://search.local/?q=${encodeURIComponent(raw)}`, `Результаты поиска: ${raw}`, "Нашлось несколько страниц по вашему запросу.");
      return;
    }
    const fullUrl = raw.startsWith("http") ? raw : `https://${raw}`;
    navigateActive(displayUrl(fullUrl), fullUrl, `Сайт ${displayUrl(fullUrl)}`, "Страница открыта через адресную строку.");
    urlRef.current?.blur();
  };

  const handleStartSearch = (q: string) => {
    onStartTimer();
    setStartSearchQuery("");
    const url = q.includes(".") ? (q.startsWith("http") ? q : `https://${q}`) : `https://search.local/?q=${encodeURIComponent(q)}`;
    navigateActive(q, url, `Результаты по запросу: ${q}`, "Совет: Ctrl + L сразу ставит курсор в адресную строку.");
  };

  const handleOpenTile = (tile: QuickAccessTile) => {
    onStartTimer();
    openTab({
      id: Date.now(),
      title: tile.title,
      url: tile.url,
      heading: tile.title,
      paragraphs: [tile.summary, "Нажмите Ctrl + D, чтобы добавить эту страницу в закладки."],
    });
    report(`Открыт сайт ${tile.domain}`);
  };

  const handleArticleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    link: NonNullable<BrowserTab["link"]>
  ) => {
    e.preventDefault();
    if (isSolved) return;
    onStartTimer();
    if (!(e.ctrlKey || e.metaKey || virtualModifiers.ctrl)) {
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
    settle({ tabs: nextTabs });
    report(`Ссылка открыта в фоновой вкладке «${link.title}»`);
  };

  // Горячие клавиши браузера (физические + виртуальные модификаторы).
  // Слушатель ставится один раз и вызывает свежий обработчик: переподписка на каждый
  // рендер теряла клавишу, нажатую сразу после модификатора.
  const handlersRef = useRef<{ keydown: (e: KeyboardEvent) => void; focus: () => void } | null>(null);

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

      if (e.code === "ControlLeft" || e.code === "ControlRight") {
        pendingCtrlRef.current = true;
        return;
      }

      const handled = (action: () => void) => {
        e.preventDefault();
        pendingCtrlRef.current = false;
        action();
      };

      if ((mod || alt) && !shift && e.code === "KeyT") return handled(openNewTab);
      if ((mod || alt) && shift && e.code === "KeyT") return handled(restoreTab);
      if ((mod || alt) && e.code === "KeyW") {
        return handled(() => activeTabId !== null && closeTab(activeTabId));
      }
      if ((mod && e.code === "KeyL") || (alt && e.code === "KeyD")) return handled(focusAddress);
      if (mod && e.code === "KeyF") return handled(openFind);
      if (mod && e.code === "KeyD") return handled(addBookmark);
      if ((ctrl && e.code === "Tab") || (alt && (e.code === "Tab" || e.code === "ArrowRight"))) {
        return handled(nextTab);
      }
      if ((mod || alt) && zoomKey !== null) return handled(() => changeZoom(zoomKey));
      if ((mod && e.code === "KeyR") || e.code === "F5") return handled(reload);
      if (mod && e.code === "KeyH") return handled(openHistory);
      if ((mod || alt) && shift && e.code === "KeyN") return handled(openIncognito);
    };

    // Настоящий браузер забрал Ctrl + T / Ctrl + Tab (открыл свою вкладку) — когда ученик
    // вернулся, включаем виртуальный Ctrl: останется нажать вторую клавишу.
    const handleFocus = () => {
      if (!pendingCtrlRef.current || isSolved) return;
      pendingCtrlRef.current = false;
      if (reserved && !systemCapture && !virtualModifiers.ctrl) {
        onToggleVirtualCtrl();
        report(`Браузер забрал ${reserved.combo} себе — включили виртуальный Ctrl`, false);
      }
    };

    handlersRef.current = { keydown: handleKeyDown, focus: handleFocus };
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => handlersRef.current?.keydown(e);
    const onFocus = () => handlersRef.current?.focus();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Забыли переключить раскладку: «ФЗШ» ищем как «API»
  const pageText = activeTab ? [activeTab.heading, ...activeTab.paragraphs].join(" ").toLowerCase() : "";
  const effectiveFindQuery =
    hasCyrillic(findQuery) && activeTab && !pageText.includes(findQuery.trim().toLowerCase())
      ? ruToLatin(findQuery)
      : findQuery;
  const findConverted = effectiveFindQuery !== findQuery;
  const highlight = findOpen ? effectiveFindQuery : "";

  const findMatchesCount = (() => {
    if (!findOpen || !effectiveFindQuery.trim() || !activeTab) return 0;
    const escaped = effectiveFindQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = [activeTab.heading, ...activeTab.paragraphs].join(" ").match(new RegExp(escaped, "gi"));
    return matches ? matches.length : 0;
  })();

  const incognitoActive = activeTab?.url === INCOGNITO_URL;
  const bookmarked = Boolean(activeTab && bookmarks.some((b) => b.url === activeTab.url));
  const history = [
    ...tabs
      .filter((t) => t.url && !t.url.startsWith("bind://") && t.url !== INCOGNITO_URL && t.url !== START_URL)
      .map((t) => ({ title: t.title, url: t.url, time: "сейчас" })),
    ...PAST_HISTORY,
  ];

  const OmniIcon =
    !activeTab || isStartPage(activeTab.url)
      ? Search
      : activeTab.url.startsWith("https://")
        ? Lock
        : faviconFor(activeTab.url).Icon;

  return (
    <section className="flex flex-col overflow-hidden rounded-[14px] border border-border-subtle bg-bg-card shadow-card">
      <BrowserKeyHelper
        status={statusLine}
        done={statusDone}
        reserved={reserved}
        ctrlHeld={virtualModifiers.ctrl}
        systemCapture={systemCapture}
        onToggleCtrl={onToggleVirtualCtrl}
      />

      <TabStrip
        tabs={tabs}
        activeId={activeTabId}
        incognito={incognitoActive}
        onSelect={(id) => {
          selectTab(id);
          const tab = tabs.find((t) => t.id === id);
          if (tab) report(`Переключено на «${tab.title}»`);
        }}
        onClose={closeTab}
        onNewTab={openNewTab}
      />

      {/* Панель инструментов: навигация, адресная строка, меню */}
      <div className="relative flex items-center gap-1 bg-bg-elevated px-2 py-1.5">
        <button type="button" disabled aria-label="Назад" className={TOOL_BUTTON}>
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button type="button" disabled aria-label="Вперёд" className={TOOL_BUTTON}>
          <ArrowRight className="h-4 w-4" />
        </button>
        <button type="button" onClick={reload} title="Обновить (F5 / Ctrl + R)" aria-label="Обновить" className={TOOL_BUTTON}>
          <RotateCw className={cn("h-4 w-4", reloading && "animate-spin")} />
        </button>

        <form
          className="relative mx-1 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            submitAddress();
          }}
        >
          <OmniIcon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
          />
          <input
            ref={urlRef}
            type="text"
            aria-label="Адресная строка"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            placeholder="Введите запрос или адрес сайта"
            className="h-9 w-full rounded-full border border-transparent bg-bg-primary pl-9 pr-20 text-[13px] text-text-primary outline-none transition-colors placeholder:text-text-muted hover:bg-text-primary/5 focus:border-accent focus:bg-bg-card"
          />
          {zoom !== 100 && (
            <span
              title="Масштаб страницы (Ctrl + 0 — вернуть 100%)"
              className="absolute right-10 top-1/2 -translate-y-1/2 rounded-full bg-accent/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-accent"
            >
              {zoom}%
            </span>
          )}
          <button
            type="button"
            onClick={addBookmark}
            title="Добавить в закладки (Ctrl + D)"
            aria-label="Добавить в закладки"
            className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-text-secondary hover:bg-text-primary/10"
          >
            <Star className={cn("h-4 w-4", bookmarked && "fill-accent text-accent")} />
          </button>
        </form>

        {incognitoOpen && (
          <span title="Открыто окно инкогнито" className="flex h-8 items-center gap-1 rounded-full bg-text-primary/10 px-2.5 text-[11px] text-text-secondary">
            <VenetianMask className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Инкогнито</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          title="Настройки и управление"
          aria-label="Меню браузера"
          aria-expanded={menuOpen}
          className={TOOL_BUTTON}
        >
          <MoreVertical className="h-4 w-4" />
        </button>

        {menuOpen && (
          <BrowserMenu
            zoom={zoom}
            onClose={() => setMenuOpen(false)}
            onNewTab={openNewTab}
            onIncognito={openIncognito}
            onHistory={openHistory}
            onBookmark={addBookmark}
            onFind={openFind}
            onZoom={changeZoom}
          />
        )}
      </div>

      {/* Панель закладок */}
      <div className="relative flex h-8 items-center gap-1 overflow-hidden border-b border-border-subtle bg-bg-elevated px-3 text-[11px]">
        {bookmarks.length === 0 ? (
          <span className="flex items-center gap-1.5 text-text-muted">
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            Чтобы добавить страницу в закладки, нажмите звёздочку или Ctrl + D
          </span>
        ) : (
          bookmarks.map((bm) => {
            const { Icon, tone } = faviconFor(bm.url);
            return (
              <span key={bm.title} className="flex h-6 items-center gap-1.5 rounded-full px-2 text-text-primary hover:bg-text-primary/10">
                <Icon className={cn("h-3.5 w-3.5", tone)} aria-hidden="true" />
                {bm.title}
              </span>
            );
          })
        )}
        {reloading && (
          <span aria-hidden="true" className="absolute left-0 right-0 top-0 h-0.5 animate-pulse bg-accent" />
        )}
      </div>

      {/* Окно страницы */}
      <div className="relative">
        {findOpen && (
          <FindBar
            ref={findRef}
            query={findQuery}
            matches={findMatchesCount}
            convertedTo={findConverted ? ruToLatin(findQuery.trim()) : null}
            onChange={(val) => {
              onStartTimer();
              setFindQuery(val);
              settle({ findQuery: val, findOpen: true });
            }}
            onClose={() => setFindOpen(false)}
          />
        )}
        <div
          onContextMenu={onContextMenuBlocked}
          className={cn("h-[340px] overflow-auto bg-bg-card transition-opacity", reloading && "opacity-60")}
        >
          {activeTab ? (
            <div style={{ zoom: zoom / 100 }} className="flex min-h-full flex-col">
              {isStartPage(activeTab.url) ? (
                <BrowserStartPage
                  searchQuery={startSearchQuery}
                  highlightQuery={highlight}
                  onSearchQueryChange={setStartSearchQuery}
                  onSearchSubmit={handleStartSearch}
                  onOpenTile={handleOpenTile}
                />
              ) : (
                <PageView
                  tab={activeTab}
                  highlight={highlight}
                  linkHint={linkHint}
                  history={history}
                  onLinkClick={handleArticleLinkClick}
                />
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-text-secondary">
              Все вкладки закрыты.
              <span className="text-xs text-text-muted">Нажмите Ctrl + T (Alt + T) или «+» вверху, чтобы открыть новую.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
