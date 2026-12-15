import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { IconTile } from './icon';

const TONE = { default: '', success: 'text-success', warning: 'text-warning', danger: 'text-danger' } as const;

/** Summary number with an icon tile. `icon` is a key from shared/ui/icon.tsx. */
export function StatCard({
  label,
  value,
  icon,
  tone = 'default',
  hint,
}: {
  label: string;
  value: ReactNode;
  icon: string;
  tone?: keyof typeof TONE;
  hint?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-[14px] border border-border bg-card p-4">
      <IconTile n={icon} size="lg" />
      <div className="min-w-0">
        <div className={cn('truncate text-2xl leading-tight font-bold', TONE[tone])}>{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
      </div>
    </div>
  );
}

/** Responsive row of StatCards. `cols` = number of columns on large screens. */
export const StatGrid = ({ cols = 4, children }: { cols?: 3 | 4; children: ReactNode }) => (
  <div className={cn('mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2', cols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>{children}</div>
);
