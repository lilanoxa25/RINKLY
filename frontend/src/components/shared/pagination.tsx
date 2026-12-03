import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui";
import { formatNumber } from "@/lib/format";
import type { PaginationMeta } from "@/types";

export function Pagination({
  meta,
  onPageChange,
}: {
  meta?: PaginationMeta;
  onPageChange: (page: number) => void;
}) {
  if (!meta || meta.total === 0) return null;

  const from = (meta.page - 1) * meta.pageSize + 1;
  const to = Math.min(meta.page * meta.pageSize, meta.total);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-1 pt-3 sm:flex-row">
      <p className="text-[11.5px] text-ink-dim">
        {formatNumber(from)}–{formatNumber(to)} из {formatNumber(meta.total)}
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPageChange(meta.page - 1)}
          disabled={!meta.hasPrev}
          aria-label="Предыдущая страница"
        >
          <ChevronLeft />
        </Button>
        <span className="tabular px-2 text-[12px] text-ink-soft">
          {meta.page} / {meta.totalPages}
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          onClick={() => onPageChange(meta.page + 1)}
          disabled={!meta.hasNext}
          aria-label="Следующая страница"
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
