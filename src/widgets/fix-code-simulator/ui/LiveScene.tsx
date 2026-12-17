import { useEffect, type RefObject } from "react";
import { SCENE_SANDBOX, SCENE_SRCDOC, syncScene } from "../model/scene";
import type { CodeState } from "../model/types";

interface LiveSceneProps {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  code: CodeState;
  showBoxes: boolean;
  focus: string;
}

/** Живая сцена в изолированном iframe. Код обновляется на месте, без перезагрузки. */
export function LiveScene({ iframeRef, code, showBoxes, focus }: LiveSceneProps) {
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

  return (
    <iframe
      ref={iframeRef}
      title="Живая сцена: результат твоего кода"
      sandbox={SCENE_SANDBOX}
      srcDoc={SCENE_SRCDOC}
      onLoad={apply}
      className="h-[300px] w-full rounded-lg border border-border-subtle bg-white"
    />
  );
}
