import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { activeProfile, shouldAskProfile } from "@/shared/lib";
import { cleanClassCode } from "../api/classApi";
import { ProfileDialog } from "./ProfileDialog";

/** Строка «Занимается Аня» на главной. На общем компьютере сама спрашивает, кто пришёл. */
export function WhoButton() {
  const [params, setParams] = useSearchParams();
  const linkCode = cleanClassCode(params.get("class") ?? "");
  const [open, setOpen] = useState(() => linkCode !== "" || shouldAskProfile());
  const me = activeProfile();

  return (
    <>
      <p className="mt-3 flex flex-wrap items-center gap-x-2 text-base text-text-secondary">
        {me && (
          <span>
            Занимается <strong className="text-text-primary">{me.name}</strong>
            {me.className && `, ${me.className}`}
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-10 cursor-pointer font-semibold text-text-primary underline underline-offset-4"
        >
          {me ? "Это не я" : "Кто занимается?"}
        </button>
      </p>
      {open && (
        <ProfileDialog
          classCode={linkCode}
          onClose={() => {
            setOpen(false);
            if (linkCode) setParams({}, { replace: true });
          }}
        />
      )}
    </>
  );
}
