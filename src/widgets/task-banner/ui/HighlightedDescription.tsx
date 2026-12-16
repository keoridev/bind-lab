import { Fragment } from "react";
import { splitHighlights } from "../lib/highlight";

export function HighlightedDescription({ text }: { text: string }) {
  return (
    <>
      {splitHighlights(text).map((part, idx) =>
        part.highlighted ? (
          <span
            key={idx}
            className="mx-0.5 inline-block rounded-md border border-accent/25 bg-accent/10 px-1.5 py-0.5 font-mono text-[0.88em] font-semibold text-accent-soft"
          >
            {part.text}
          </span>
        ) : (
          <Fragment key={idx}>{part.text}</Fragment>
        )
      )}
    </>
  );
}
