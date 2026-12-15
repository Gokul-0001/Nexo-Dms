import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { Select } from './input';

/** Page numbers with ellipsis: 1 … 4 5 [6] 7 8 … 20 */
const pageList = (cur: number, total: number): (number | '…')[] => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const from = Math.max(2, cur - 1);
  const to = Math.min(total - 1, cur + 1);
  if (from > 2) out.push('…');
  for (let i = from; i <= to; i++) out.push(i);
  if (to < total - 1) out.push('…');
  out.push(total);
  return out;
};

/** Client-side pagination state. Pass the filtered rows; render `pageRows`. Resets to page 1 when `resetKey` changes. */
export function usePagination<T>(rows: T[], resetKey: unknown, initialSize = 10) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(initialSize);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => setPage(1), [resetKey, size]);
  const cur = Math.min(page, pages);
  const pageRows = useMemo(() => rows.slice((cur - 1) * size, cur * size), [rows, cur, size]);
  return { page: cur, setPage, size, setSize, pages, pageRows, total: rows.length };
}

const btn =
  'grid size-8 place-items-center rounded-lg border border-border text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40';

export function Pagination({
  page,
  pages,
  size,
  total,
  onPage,
  onSize,
  sizes = [10, 25, 50],
  unit,
}: {
  page: number;
  pages: number;
  size: number;
  total: number;
  onPage: (p: number) => void;
  onSize: (n: number) => void;
  sizes?: number[];
  /** What is being paged, e.g. "clients". Shown as "of 12 clients" and "Clients per page". */
  unit?: string;
}) {
  const from = total === 0 ? 0 : (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-sm">
      <div className="flex items-center gap-3 text-muted-foreground">
        <span>
          Showing{' '}
          <b className="text-foreground">
            {from}–{to}
          </b>{' '}
          of <b className="text-foreground">{total}</b>
          {unit ? ` ${unit}` : ''}
        </span>
        <label className="flex items-center gap-1.5">
          {unit ? `${unit[0].toUpperCase()}${unit.slice(1)} per page` : 'Rows'}
          <Select className="h-8 w-auto py-0" value={size} onChange={(e) => onSize(Number(e.target.value))}>
            {sizes.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </Select>
        </label>
      </div>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button
          className={cn(btn, 'bg-card hover:bg-muted')}
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>
        {pageList(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={'e' + i} className="px-1 text-muted-foreground">
              …
            </span>
          ) : (
            <button
              key={p}
              onClick={() => onPage(p)}
              aria-current={p === page ? 'page' : undefined}
              className={cn(btn, p === page ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted')}
            >
              {p}
            </button>
          ),
        )}
        <button
          className={cn(btn, 'bg-card hover:bg-muted')}
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </nav>
    </div>
  );
}
