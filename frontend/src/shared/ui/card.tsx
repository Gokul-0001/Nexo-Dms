import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/** Content panel. Any <h3> inside becomes the card title. */
export const Card = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn('mb-4 rounded-[14px] border border-border bg-card p-4 [&_h3]:mb-2.5 [&_h3]:text-base [&_h3]:font-semibold', className)}
    {...p}
  />
);
