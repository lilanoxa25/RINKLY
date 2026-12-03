import { cn } from "@/lib/utils";

export function RinklyMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("size-8", className)}
    >
      <rect
        x="3.25"
        y="6.25"
        width="25.5"
        height="19.5"
        rx="6"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.55"
      />
      <path d="M16 6.5v19" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="4.6" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
      <circle cx="16" cy="16" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function RinklyLogo({
  className,
  compact = false,
  subtitle,
}: {
  className?: string;
  compact?: boolean;
  subtitle?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="relative text-primary">
        <RinklyMark className="size-8" />
        <span className="absolute inset-x-1 -bottom-0.5 h-px ice-line" aria-hidden />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[17px] font-bold tracking-[0.16em] text-foreground">
            RINKLY
          </span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.24em] text-ink-dim">
            {subtitle ?? "Hockey Club OS"}
          </span>
        </span>
      ) : null}
    </div>
  );
}
