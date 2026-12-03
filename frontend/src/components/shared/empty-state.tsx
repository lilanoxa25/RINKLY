import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface/30 px-6 text-center",
        compact ? "py-8" : "py-14",
        className,
      )}
    >
      {icon ? (
        <span className="mb-3 flex size-11 items-center justify-center rounded-full border border-border bg-card text-ink-dim [&_svg]:size-5">
          {icon}
        </span>
      ) : null}
      <p className="font-display text-[15px] font-semibold">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-[12.5px] text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
