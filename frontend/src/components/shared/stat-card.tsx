import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  accent?: "primary" | "success" | "warning" | "danger" | "neutral";
  className?: string;
}

const accentRing: Record<string, string> = {
  primary: "text-primary bg-primary/10 border-primary/20",
  success: "text-success bg-success/10 border-success/20",
  warning: "text-warning bg-warning/10 border-warning/20",
  danger: "text-destructive bg-destructive/10 border-destructive/20",
  neutral: "text-ink-soft bg-secondary border-border",
};

export function StatCard({ label, value, hint, icon, accent = "neutral", className }: StatCardProps) {
  return (
    <div
      className={cn(
        "group relative flex flex-col gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-border/90",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-dim">{label}</p>
        {icon ? (
          <span
            className={cn(
              "flex size-7 items-center justify-center rounded-md border [&_svg]:size-3.5",
              accentRing[accent],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <div className="flex items-end gap-2">
        <span className="tabular text-[26px] font-semibold leading-none tracking-tight">{value}</span>
        {hint ? <span className="pb-0.5 text-[11px] text-ink-dim">{hint}</span> : null}
      </div>
    </div>
  );
}

export function StatStrip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 divide-border overflow-hidden rounded-lg border border-border bg-card lg:grid-cols-4 lg:divide-x",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StatStripItem({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 border-b border-border p-4 last:border-b-0 lg:border-b-0 [&:nth-child(2)]:border-b-0">
      <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-ink-dim">{label}</p>
      <div className="flex items-baseline gap-2">
        <span className="tabular text-[22px] font-semibold leading-none">{value}</span>
        {hint ? <span className="text-[11px] text-ink-dim">{hint}</span> : null}
      </div>
    </div>
  );
}
