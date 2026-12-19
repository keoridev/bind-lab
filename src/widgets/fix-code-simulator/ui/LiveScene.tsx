import { useEffect, type RefObject } from "react";
import { SCENE_SANDBOX, SCENE_SRCDOC, syncScene } from "../model/scene";
import type { CodeState } from "../model/types";

/** Документы сцены, на которые уже повешена защита от переходов по ссылкам. */
const guardedDocs = new WeakSet<Document>();

interface LiveSceneProps {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  code: CodeState;
  showBoxes: boolean;
  focus: string;
  title?: string;
  className?: string;
}

/** Живая сцена в изолированном iframe. Код обновляется на месте, без перезагрузки. */
export function LiveScene({
  iframeRef,
  code,
  showBoxes,
  focus,
  title = "Живая сцена: результат твоего кода",
  className,
}: LiveSceneProps) {
  const apply = () =>
    syncScene(iframeRef.current?.contentDocument ?? null, {
      ...code,
      showBoxes,
      focus,
    });

  useEffect(() => {
    apply();
    // apply замыкает актуальные code/showBoxes/focus
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code.html, code.css, showBoxes, focus]);

  // Ссылки и формы из кода ученика не должны никуда вести: клик по <a href="#"> иначе
  // уводит iframe на адрес приложения, и сцена «сбрасывается».
  const guard = () => {
    const doc = iframeRef.current?.contentDocument;
    if (!doc || guardedDocs.has(doc)) return;
    guardedDocs.add(doc);
    const stop = (e: Event) => {
      const t = e.target as Element | null;
      if (e.type === "submit" || t?.closest?.("a[href], area[href]")) e.preventDefault();
    };
    for (const type of ["click", "auxclick", "submit"]) doc.addEventListener(type, stop, true);
  };

  return (
    <iframe
      ref={iframeRef}
      title={title}
      sandbox={SCENE_SANDBOX}
      srcDoc={SCENE_SRCDOC}
      onLoad={() => {
        guard();
        apply();
      }}
      className={className ?? "h-full min-h-0 w-full flex-1 bg-white"}
    />
  );
}
