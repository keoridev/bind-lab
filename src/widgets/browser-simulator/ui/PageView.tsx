import { Link2, VenetianMask } from "lucide-react";
import { displayUrl, faviconFor, HISTORY_URL, INCOGNITO_URL } from "../model/favicon";
import type { BrowserTab } from "../model/startPage";
import { HighlightText } from "./HighlightText";

interface PageViewProps {
  tab: BrowserTab;
  highlight: string;
  linkHint: boolean;
  history: { title: string; url: string; time: string }[];
  onLinkClick: (e: React.MouseEvent<HTMLAnchorElement>, link: NonNullable<BrowserTab["link"]>) => void;
}

/** Содержимое вкладки: обычная статья, история или окно инкогнито. */
export function PageView({ tab, highlight, linkHint, history, onLinkClick }: PageViewProps) {
  if (tab.url === INCOGNITO_URL) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#35363a] px-6 py-10 text-center text-[#e8eaed]">
        <VenetianMask className="h-14 w-14 opacity-90" aria-hidden="true" />
        <h3 className="text-lg font-semibold">Вы в режиме инкогнито</h3>
        <p className="max-w-md text-xs leading-relaxed text-[#bdc1c6]">
          Браузер не сохранит историю, файлы cookie и данные форм. Удобно на чужом компьютере:
          после закрытия окна никто не увидит, куда вы заходили.
        </p>
      </div>
    );
  }

  if (tab.url === HISTORY_URL) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-5">
        <h3 className="mb-3 text-lg font-semibold text-text-primary">История</h3>
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-elevated">
          <p className="border-b border-border-subtle px-4 py-2 text-[11px] font-medium text-text-muted">Сегодня</p>
          {history.map((item) => {
            const { Icon, tone } = faviconFor(item.url);
            return (
              <div key={item.url + item.time} className="flex items-center gap-3 px-4 py-2 text-xs hover:bg-text-primary/5">
                <span className="w-10 shrink-0 font-mono text-[11px] text-text-muted">{item.time}</span>
                <Icon className={`h-3.5 w-3.5 shrink-0 ${tone}`} aria-hidden="true" />
                <span className="truncate text-text-primary">{item.title}</span>
                <span className="truncate font-mono text-[11px] text-text-muted">{displayUrl(item.url)}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const { Icon, tone } = faviconFor(tab.url);
  const host = displayUrl(tab.url).split("/")[0];
  return (
    <article className="flex-1">
      {/* Шапка «сайта» */}
      <header className="flex items-center gap-2 border-b border-border-subtle px-6 py-2.5 text-xs">
        <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
        <span className="font-semibold text-text-primary">{host || "Страница"}</span>
        <nav aria-hidden="true" className="ml-auto hidden gap-4 text-text-muted sm:flex">
          <span>Главная</span>
          <span>Статьи</span>
          <span>О проекте</span>
        </nav>
      </header>
      <div className="mx-auto max-w-2xl space-y-3 px-6 py-5">
        <h3 className="text-xl font-semibold leading-snug text-text-primary">
          <HighlightText text={tab.heading} query={highlight} />
        </h3>
        {tab.paragraphs.map((p, idx) => (
          <p key={idx} className="text-sm leading-relaxed text-text-secondary">
            <HighlightText text={p} query={highlight} />
          </p>
        ))}
        {tab.link && (
          <div className="space-y-1.5 pt-1">
            <a
              href={tab.link.url}
              onClick={(e) => onLinkClick(e, tab.link!)}
              onAuxClick={(e) => e.preventDefault()}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-accent underline underline-offset-2 hover:text-accent-hover"
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {tab.link.label}
            </a>
            {linkHint && (
              <p className="rounded-md bg-warning/15 px-2.5 py-1.5 text-xs text-warning">
                Обычный клик открыл бы ссылку вместо статьи. Зажмите Ctrl и кликните по ссылке.
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
