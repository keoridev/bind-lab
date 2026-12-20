import { useRef, useState } from "react";
import { CheckCircle2, Play, XCircle } from "lucide-react";
import { runChecks } from "../model/runChecks";
import { syncScene } from "../model/scene";
import type { Check, CodeState } from "../model/types";
import { LiveScene } from "./LiveScene";

interface TaskVerifierProps {
  starter: CodeState;
  solution: CodeState;
  focus: string;
  /** null — проверки ещё не разобраны (ошибка в JSON) */
  checks: Check[] | null;
}

type Verdict = { starterFails: boolean; starterMsg: string[]; solutionPasses: boolean; solutionMsg: string[] };

/**
 * Для админки: две живые сцены (стартовый код и решение) и проверка уровня.
 * Хороший уровень: стартовый код проверку НЕ проходит, решение — проходит.
 */
export function TaskVerifier({ starter, solution, focus, checks }: TaskVerifierProps) {
  const starterRef = useRef<HTMLIFrameElement | null>(null);
  const solutionRef = useRef<HTMLIFrameElement | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  const run = () => {
    if (!checks) return;
    const s = starterRef.current?.contentDocument;
    const f = solutionRef.current?.contentDocument;
    if (!s || !f) return;
    syncScene(s, { ...starter, showBoxes: false, focus });
    syncScene(f, { ...solution, showBoxes: false, focus });
    const rs = runChecks(s, checks);
    const rf = runChecks(f, checks);
    setVerdict({
      starterFails: !rs.ok,
      starterMsg: rs.ok ? [] : rs.failures,
      solutionPasses: rf.ok,
      solutionMsg: rf.ok ? [] : rf.failures,
    });
  };

  const scene = (label: string, ref: typeof starterRef, code: CodeState, title: string) => (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold text-text-secondary">{label}</span>
      <div className="flex h-56 flex-col overflow-hidden rounded-lg border border-border-subtle">
        <LiveScene iframeRef={ref} code={code} showBoxes={false} focus={focus} title={title} />
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {scene("Старт (сломано)", starterRef, starter, "Админка: стартовый код")}
        {scene("Решение (образец)", solutionRef, solution, "Админка: решение")}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={run}
          disabled={!checks}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-1.5 text-xs font-semibold text-text-primary hover:border-border-strong disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          Проверить уровень
        </button>
        {!checks && <span className="text-[12px] text-error">Сначала исправь проверки (JSON).</span>}
      </div>
      {verdict && (
        <ul className="flex flex-col gap-1 text-[12.5px]" data-testid="verifier-result">
          <li className="flex items-start gap-1.5">
            {verdict.starterFails ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            ) : (
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-error" />
            )}
            <span>
              {verdict.starterFails
                ? `Старт не проходит проверку — хорошо. Ученик увидит: «${verdict.starterMsg[0]}»`
                : "Старт уже проходит проверку — ученику нечего чинить. Сломай код сильнее или добавь проверку."}
            </span>
          </li>
          <li className="flex items-start gap-1.5">
            {verdict.solutionPasses ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
            ) : (
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-error" />
            )}
            <span>
              {verdict.solutionPasses
                ? "Решение проходит все проверки."
                : `Решение не проходит: ${verdict.solutionMsg.slice(0, 2).join(" · ")}`}
            </span>
          </li>
        </ul>
      )}
    </div>
  );
}
