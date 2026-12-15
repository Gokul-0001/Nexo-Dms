import type { HTMLAttributes } from 'react';
import { cn } from '@/shared/lib/cn';

/** Form fields side by side (stacked on phones). */
export const FormRow = ({ className, center, ...p }: HTMLAttributes<HTMLDivElement> & { center?: boolean }) => (
  <div
    className={cn('flex gap-3 *:min-w-0 *:flex-1 max-sm:flex-col max-sm:items-stretch', center ? 'items-center' : 'items-end', className)}
    {...p}
  />
);

/** Row of filter controls above a table or calendar. */
export const Filters = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('mb-3.5 flex flex-wrap gap-2.5 [&>*]:w-auto [&>*]:min-w-[150px]', className)} {...p} />
);

/** Small uppercase heading that splits a long form into sections. */
export const FormSection = ({ title, className }: { title: string; className?: string }) => (
  <div
    className={cn(
      'mt-6 mb-1 border-b border-border pb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase first:mt-3',
      className,
    )}
  >
    {title}
  </div>
);

/** Right-aligned row of buttons at the bottom of a form. Inside a Modal it becomes the dialog's fixed footer. */
export const Actions = ({ className, ...p }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('modal-actions mt-4 flex flex-wrap items-center justify-end gap-2', className)} {...p} />
);
