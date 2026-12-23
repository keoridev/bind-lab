import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/shared/lib";
import { buildSetupSql } from "../model/setupSql";
import { btnMain, btnPlain, panel } from "./styles";

interface SetupGuideProps {
  userId: string;
  email?: string;
  title: string;
  onRetry: () => void;
}

/** Настройка базы за один раз: скопировать готовый SQL, запустить, проверить. */
export function SetupGuide({ userId, email, title, onRetry }: SetupGuideProps) {
  const [copied, setCopied] = useState(false);
  const sql = buildSetupSql(userId);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
    } catch {
      toast.error("Браузер не дал скопировать. Открой текст ниже и скопируй его сам.");
    }
  };

  return (
    <section className={cn(panel, "mx-auto max-w-2xl text-base text-text-secondary")} data-testid="admin-setup">
      <h2 className="text-xl font-bold text-text-primary">{title}</h2>
      <p className="mt-1">
        Это делает владелец сайта, один раз. {email && <>Доступ получит аккаунт {email}.</>}
      </p>
      <ol className="mt-4 flex list-decimal flex-col gap-4 pl-6">
        <li>
          Скопируй готовый текст. Менять в нём ничего не нужно.
          <div className="mt-2">
            <button type="button" onClick={() => void copy()} className={btnMain}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Скопировано" : "Скопировать SQL"}
            </button>
          </div>
        </li>
        <li>
          Открой{" "}
          <a
            href="https://supabase.com/dashboard/project/_/sql/new"
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-text-primary underline underline-offset-4"
          >
            SQL Editor в Supabase
          </a>
          , выбери проект BindLab, вставь текст и нажми Run. Supabase
          может предупредить об опасных командах: так он реагирует на обновление правил доступа.
          Подтверди запуск, твои данные останутся на месте.
        </li>
        <li>
          Вернись сюда и проверь.
          <div className="mt-2">
            <button type="button" onClick={onRetry} className={btnPlain}>
              <RefreshCw className="h-4 w-4" />
              Проверить доступ
            </button>
          </div>
        </li>
      </ol>
      <details className="mt-5">
        <summary className="cursor-pointer text-sm">Показать текст SQL</summary>
        <textarea
          readOnly
          value={sql}
          aria-label="Текст SQL"
          onFocus={(e) => e.currentTarget.select()}
          className="mt-2 h-56 w-full rounded-lg border border-border-subtle bg-bg-primary p-3 font-mono text-xs text-text-primary"
        />
      </details>
    </section>
  );
}
