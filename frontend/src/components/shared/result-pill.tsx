import { cn } from "@/lib/utils";
import { OUTCOME_LABELS, OUTCOME_SHORT } from "@/lib/format";

/**
 * Единый «score bug» результата матча во всём приложении.
 * Победа — зелёный, поражение — красный, ничья — нейтральный,
 * предстоящий матч — синий, идёт — яркий янтарный акцент.
 */
export function ResultPill({
  outcome,
  overtime,
  className,
  withLabel = false,
}: {
  outcome?: "WIN" | "LOSS" | "DRAW" | string | null;
  overtime?: boolean | null;
  className?: string;
  withLabel?: boolean;
}) {
  if (!outcome) {
    return (
      <span
        className={cn(
          "inline-flex h-6 items-center justify-center rounded-md border border-border bg-secondary/60 px-2 text-[11px] text-ink-dim",
          className,
        )}
      >
        —
      </span>
    );
  }
  const styles =
    outcome === "WIN"
      ? "border-success/35 bg-success/12 text-success"
      : outcome === "LOSS"
        ? "border-[#E05252]/40 bg-[#E05252]/12 text-[#E86A6A]"
        : "border-border bg-secondary text-ink-soft";
  const label = OUTCOME_LABELS[outcome] ?? outcome;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center justify-center gap-1.5 rounded-md border px-2 text-[11px] font-semibold leading-none",
        styles,
        className,
      )}
      title={withLabel ? label : undefined}
    >
      <span aria-hidden>{OUTCOME_SHORT[outcome] ?? label}</span>
      {withLabel ? <span className="font-medium">{label}</span> : null}
      {overtime && outcome === "LOSS" ? (
        <span className="text-[9.5px] font-medium opacity-80">ОТ</span>
      ) : null}
    </span>
  );
}
