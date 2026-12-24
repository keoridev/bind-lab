import { useState } from "react";
import { CodeTypingArea, type TypingMetrics } from "@/features/code-typing";
import { cn, profileKey } from "@/shared/lib";
import { loadBests, saveBest, type CodeLabBests } from "../model/bests";
import {
  LANGUAGE_LABELS,
  LANGUAGE_ORDER,
  SNIPPETS,
  type LabLanguage,
} from "../model/snippets";

const LAST_CHOICE_KEY = profileKey("bindlab-codelab-last");

function readLastChoice(): { language: LabLanguage; snippetIdx: number } {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_CHOICE_KEY) ?? "null") as {
      language?: unknown;
      snippetIdx?: unknown;
    } | null;
    const language = LANGUAGE_ORDER.find((l) => l === raw?.language);
    if (language) {
      const idx = Number(raw?.snippetIdx);
      const ok = Number.isInteger(idx) && idx >= 0 && idx < SNIPPETS[language].length;
      return { language, snippetIdx: ok ? idx : 0 };
    }
  } catch {
    // битое значение — начинаем с первого пресета
  }
  return { language: "html", snippetIdx: 0 };
}

function writeLastChoice(language: LabLanguage, snippetIdx: number): void {
  try {
    localStorage.setItem(LAST_CHOICE_KEY, JSON.stringify({ language, snippetIdx }));
  } catch {
    // ignore
  }
}

/** Набор кода: HTML/CSS, Python, JS/TS и короткие тренировки символов. Прогресс курса не затрагивает. */
export function CodeTypingLab() {
  const [initial] = useState(readLastChoice);
  const [language, setLanguage] = useState<LabLanguage>(initial.language);
  const [snippetIdx, setSnippetIdx] = useState(initial.snippetIdx);
  const [attempt, setAttempt] = useState(0);
  const [bests, setBests] = useState<CodeLabBests>(() => loadBests());

  const snippets = SNIPPETS[language];
  const snippet = snippets[snippetIdx] ?? snippets[0];

  const pick = (lang: LabLanguage, idx: number) => {
    setLanguage(lang);
    setSnippetIdx(idx);
    writeLastChoice(lang, idx);
    setAttempt((n) => n + 1);
  };

  const onFinish = (m: TypingMetrics) => {
    setBests((prev) =>
      saveBest(prev, snippet.id, {
        cpm: m.cpm,
        accuracy: m.accuracy,
        timeMs: m.activeMs,
      }),
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Язык"
          className="inline-flex rounded-lg border border-border-subtle bg-bg-elevated p-0.5"
        >
          {LANGUAGE_ORDER.map((lang) => (
            <button
              key={lang}
              type="button"
              role="tab"
              aria-selected={lang === language}
              onClick={() => pick(lang, 0)}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1 text-[13px] font-medium transition-colors",
                lang === language
                  ? "bg-bg-primary text-text-primary shadow-sm"
                  : "text-text-secondary hover:text-text-primary",
              )}
            >
              {LANGUAGE_LABELS[lang]}
            </button>
          ))}
        </div>
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Пресеты"
        >
          {snippets.map((sn, i) => (
            <button
              key={sn.id}
              type="button"
              onClick={() => pick(language, i)}
              aria-pressed={i === snippetIdx}
              className={cn(
                "cursor-pointer rounded-md border px-2.5 py-1 text-xs transition-colors",
                i === snippetIdx
                  ? "border-topic-fixcode/50 bg-topic-fixcode/10 text-text-primary"
                  : "border-border-subtle text-text-secondary hover:text-text-primary",
              )}
            >
              {sn.title}
              {bests[sn.id] && (
                <span aria-label="есть рекорд" className="ml-1 text-warning">
                  ●
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <CodeTypingArea
        key={`${snippet.id}:${attempt}`}
        text={snippet.code}
        best={bests[snippet.id]}
        onFinish={onFinish}
        onRestart={() => setAttempt((n) => n + 1)}
        onNext={() => pick(language, (snippetIdx + 1) % snippets.length)}
      />
    </section>
  );
}
