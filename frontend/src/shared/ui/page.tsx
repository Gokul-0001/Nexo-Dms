import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export const Empty = ({ children }: { children: ReactNode }) => <div className="p-7 text-center text-muted-foreground">{children}</div>;

export const PageHead = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => (
  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
    <div>
      <h2 className="text-xl font-bold">{title}</h2>
      {sub && <div className="mt-0.5 text-muted-foreground">{sub}</div>}
    </div>
    <div className="flex flex-wrap items-center gap-2">{children}</div>
  </div>
);

export const initials = (n: string) =>
  n
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
export const Avatar = ({ name, sm }: { name: string; sm?: boolean }) => (
  <div
    className={cn(
      'grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 font-bold text-white',
      sm ? 'size-7 text-xs' : 'size-9',
    )}
  >
    {initials(name)}
  </div>
);

/** Highlighted message box. tone: warning (default) | info | danger */
export const Note = ({
  tone = 'warning',
  className,
  children,
}: {
  tone?: 'warning' | 'info' | 'danger';
  className?: string;
  children: ReactNode;
}) => (
  <div
    className={cn(
      'my-2.5 rounded-xl border px-3 py-2 text-sm',
      {
        warning: 'border-warning/40 bg-warning/10 text-warning',
        info: 'border-primary/40 bg-primary/10 text-primary',
        danger: 'border-danger/40 bg-danger/10 text-danger',
      }[tone],
      className,
    )}
  >
    {children}
  </div>
);
