import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { isCurrentUserAdmin } from "@/entities/level";
import { useAuthStore } from "../model/authStore";
import { ROUTES } from "@/shared/config";

/** Кнопка «Админка» — видна только админам. */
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
        "inline-flex cursor-pointer items-center justify-center min-h-10 gap-2 rounded-lg border border-border-strong px-4 text-base font-semibold text-text-primary hover:bg-surface-hover"
      }
    >
      <ShieldCheck className="h-3.5 w-3.5" />
      Админка
    </button>
  );
}
