import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4 transition-colors",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary text-ink-soft",
        primary: "border-primary/30 bg-primary/10 text-primary",
        success: "border-success/30 bg-success/10 text-success",
        warning: "border-warning/30 bg-warning/10 text-warning",
        danger: "border-destructive/30 bg-destructive/10 text-destructive",
        outline: "border-border bg-transparent text-ink-soft",
        muted: "border-transparent bg-surface text-ink-dim",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

export function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot ? <span className="size-1.5 rounded-full bg-current" aria-hidden /> : null}
      {children}
    </span>
  );
}

export function statusVariant(status: string): "default" | "primary" | "success" | "warning" | "danger" {
  switch (status) {
    case "ACTIVE":
    case "PRESENT":
    case "COMPLETED":
      return "success";
    case "INJURED":
    case "ABSENT":
      return "danger";
    case "INACTIVE":
    case "CANCELLED":
      return "muted" as "default";
    case "EXCUSED":
    case "LIVE":
      return "warning";
    case "SCHEDULED":
      return "primary";
    default:
      return "default";
  }
}

export { badgeVariants };
