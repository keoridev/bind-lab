import { cn } from "@/shared/lib";

/** Логотип Windows из четырёх квадратов. */
export function WinLogo({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn("grid h-4 w-4 grid-cols-2 gap-[2px]", className)}>
      <span className="rounded-[1px] bg-current" />
      <span className="rounded-[1px] bg-current" />
      <span className="rounded-[1px] bg-current" />
      <span className="rounded-[1px] bg-current" />
    </span>
  );
}
