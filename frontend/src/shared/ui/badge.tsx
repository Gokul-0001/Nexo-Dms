import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type Tone = 'success' | 'warning' | 'danger' | 'primary' | 'muted';
const TONE: Record<Tone, string> = {
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  danger: 'bg-danger/15 text-danger',
  primary: 'bg-primary/20 text-primary',
  muted: 'bg-muted-foreground/20 text-muted-foreground',
};
export const Badge = ({ tone = 'muted', className, children }: { tone?: Tone; className?: string; children: ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
      TONE[tone],
      className,
    )}
  >
    {children}
  </span>
);

/** Status label: maps any known status text to a colour. */
const STATUS_TONE: Record<string, Tone> = {
  Active: 'success',
  Inactive: 'muted',
  Completed: 'success',
  Draft: 'muted',
  Paused: 'warning',
  Cancelled: 'danger',
  Done: 'success',
  'In progress': 'primary',
  'Not started': 'muted',
  Postponed: 'warning',
  Skipped: 'muted',
  Blocked: 'danger',
  Posted: 'success',
  Scheduled: 'primary',
  'Not posted': 'danger',
  Rescheduled: 'warning',
  Planned: 'muted',
  Running: 'primary',
  Stopped: 'danger',
  New: 'primary',
  Contacted: 'warning',
  Qualified: 'primary',
  Converted: 'success',
  Lost: 'danger',
  Paid: 'success',
  Partial: 'warning',
  Unpaid: 'danger',
  Overdue: 'danger',
  // stage flows (SOP)
  Planning: 'muted',
  Prepared: 'primary',
  'Update requested': 'warning',
  Approved: 'success',
  Deciding: 'muted',
  Shooting: 'primary',
  'Shoot completed': 'primary',
  Uploaded: 'primary',
  Checked: 'success',
  Edited: 'primary',
  'Team correction': 'warning',
  Corrected: 'primary',
  'Client approval': 'warning',
  'Not prepared': 'muted',
  Incomplete: 'danger',
  // ads
  'Not done': 'muted',
  'Set up': 'primary',
  'Ads active': 'primary',
  'Ads stopped': 'success',
  // payments and client answers
  Pending: 'warning',
  Received: 'success',
  'Changes requested': 'warning',
  'No changes': 'success',
};
export const Tag = ({ s, children }: { s: string; children?: ReactNode }) => (
  <Badge tone={STATUS_TONE[s] ?? 'muted'}>{children ?? s}</Badge>
);
export const Late = ({ text }: { text: string }) => <Badge tone="danger">{text} late</Badge>;
