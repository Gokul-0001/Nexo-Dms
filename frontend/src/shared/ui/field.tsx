import type { ReactNode } from 'react';

/** Label + control. Wraps any input/select so the label text sits above it. */
export const Field = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <label className="mt-3 block text-xs font-semibold text-muted-foreground [&>*:not(span)]:mt-1.5">
    <span>{label}</span>
    {children}
  </label>
);
