import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

/** Read-only label/value grid, e.g. for a client's details. Empty values show a dash. */
export function DetailGrid({ items, className }: { items: { label: string; value?: ReactNode; wide?: boolean }[]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3', className)}>
      {items.map((i) => (
        <div key={i.label} className={cn('min-w-0', i.wide && 'sm:col-span-2 xl:col-span-3')}>
          <dt className="text-xs font-semibold text-muted-foreground">{i.label}</dt>
          <dd className="mt-0.5 font-medium break-words">{i.value || <span className="text-muted-foreground">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
