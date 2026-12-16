import { useEffect, useMemo, useRef } from "react";
import { Copy, Download, ImageUp } from "lucide-react";
import { toast } from "sonner";
import { buildResultReport, useSessionStore } from "@/entities/session";
import { Button } from "@/shared/ui";
import { canvasToBlob, drawResultCard } from "../model/resultCard";
import { formatReportText } from "../model/reportText";

/** Имя, карточка-картинка и текстовый отчёт для чата группы. */
export function ShareResultPanel() {
  const completedLevelIds = useSessionStore((s) => s.completedLevelIds);
  const mistakesMap = useSessionStore((s) => s.mistakesMap);
  const typingStats = useSessionStore((s) => s.typingStats);
  const groupCode = useSessionStore((s) => s.groupCode);
  const name = useSessionStore((s) => s.studentName);
  const setStudentName = useSessionStore((s) => s.setStudentName);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  const report = useMemo(
    () => buildResultReport({ completedLevelIds, mistakesMap, typingStats }),
    [completedLevelIds, mistakesMap, typingStats]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) drawResultCard(canvas, report, { name, group: groupCode });
  }, [report, name, groupCode]);

  const link = `${window.location.origin}/${groupCode ? `?group=${groupCode}` : ""}`;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(
        formatReportText(report, { name, group: groupCode, link })
      );
      toast.success("Отчёт скопирован. Вставьте его в чат группы");
    } catch {
      toast.error("Не удалось скопировать отчёт");
    }
  };

  const getBlob = () =>
    canvasRef.current ? canvasToBlob(canvasRef.current) : Promise.resolve(null);

  const download = async () => {
    const blob = await getBlob();
    if (!blob) return toast.error("Не удалось создать картинку");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "bindlab-result.png";
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyImage = async () => {
    const blob = await getBlob();
    try {
      if (!blob) throw new Error("no blob");
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      toast.success("Картинка скопирована. Вставьте её в чат");
    } catch {
      toast.error("Браузер не дал скопировать картинку. Скачайте её");
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border-subtle bg-bg-primary p-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-text-secondary">
          Имя или ник (необязательно)
          <input
            value={name}
            onChange={(e) => setStudentName(e.target.value)}
            maxLength={40}
            placeholder="Например, Аня П."
            className="h-10 w-64 rounded-xl border border-border-subtle bg-bg-card px-3 text-sm text-text-primary outline-none focus:border-accent"
          />
        </label>
        <Button
          variant="primary"
          onClick={copyText}
          startContent={<Copy className="h-4 w-4" />}
        >
          Скопировать отчёт
        </Button>
        <Button onClick={download} startContent={<Download className="h-4 w-4" />}>
          Скачать карточку
        </Button>
        {typeof ClipboardItem !== "undefined" && (
          <Button onClick={copyImage} startContent={<ImageUp className="h-4 w-4" />}>
            Копировать картинку
          </Button>
        )}
      </div>
      <canvas
        ref={canvasRef}
        aria-label="Карточка результата"
        className="w-full max-w-[600px] rounded-xl border border-border-subtle"
      />
    </div>
  );
}
