import { cn } from "@/shared/lib";

interface PageLoaderProps {
  className?: string;
  label?: string;
}

/** Индикатор загрузки для лениво подгружаемых страниц и модулей. */
export function PageLoader({ className, label = "Загрузка…" }: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex min-h-[320px] items-center justify-center gap-3 text-sm text-text-secondary",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-border-subtle border-t-accent"
      />
      {label}
    </div>
  );
}
