import { Fragment } from "react";
import { splitHighlights } from "../lib/highlight";

export function HighlightedDescription({ text }: { text: string }) {
  return (
    <>
      {splitHighlights(text).map((part, idx) =>
        part.highlighted ? (
          <span key={idx} className="font-medium text-accent-soft">
            {part.text}
          </span>
        ) : (
          <Fragment key={idx}>{part.text}</Fragment>
        )
      )}
    </>
  );
}
