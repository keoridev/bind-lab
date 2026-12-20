import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { isCurrentUserAdmin } from "@/entities/level";
import { useAuthStore } from "../model/authStore";
import { ROUTES } from "@/shared/config";

/** Кнопка «Админка уровней» — видна только админам. */
export function AdminLink({ className }: { className?: string }) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [adminId, setAdminId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    void isCurrentUserAdmin(user.id).then((ok) => {
      if (alive && ok) setAdminId(user.id);
    });
    return () => {
      alive = false;
    };
  }, [user]);

  if (!user || adminId !== user.id) return null;
  return (
    <button
      type="button"
      onClick={() => navigate(ROUTES.ADMIN)}
      className={
        className ??
        "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-bg-elevated px-3 py-2 text-xs font-semibold text-text-primary hover:border-border-strong"
      }
    >
      <ShieldCheck className="h-3.5 w-3.5" />
      Админка уровней
    </button>
  );
}
