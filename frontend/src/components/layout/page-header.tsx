import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, description, eyebrow, actions, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 border-b border-border/70 pb-5 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="space-y-1.5">
        {eyebrow ? (
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-primary/80">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-[13px] text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AddButton({
  children,
  onClick,
  asLink,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  asLink?: string;
}) {
  if (asLink) {
    return (
      <Button asChild>
        <Link to={asLink}>
          <Plus />
          {children}
        </Link>
      </Button>
    );
  }
  return (
    <Button onClick={onClick}>
      <Plus />
      {children}
    </Button>
  );
}
