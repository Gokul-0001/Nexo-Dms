import { cn } from '@/shared/lib/cn';

/** Thin progress bar. `cls` can recolor the fill (e.g. 'bg-danger'). */
export const Bar = ({ done, total, cls = '' }: { done: number; total: number; cls?: string }) => (
  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
    <i
      className={cn('block h-full bg-primary', cls === 'r' ? 'bg-danger' : cls === 'g' ? 'bg-success' : cls)}
      style={{ width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }}
    />
  </div>
);
