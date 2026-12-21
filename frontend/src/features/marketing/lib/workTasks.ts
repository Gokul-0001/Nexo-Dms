import type { WorkPriority, WorkTask } from '@/features/marketing/types';
import type { RoleLevel } from '@/shared/types/index';

export const PRIORITIES: WorkPriority[] = ['Low', 'Normal', 'High', 'Urgent'];

export const PRIORITY_TONE: Record<WorkPriority, string> = {
  Low: 'bg-muted text-muted-foreground',
  Normal: 'bg-primary/12 text-primary',
  High: 'bg-warning/15 text-warning',
  Urgent: 'bg-danger/15 text-danger',
};

/** Past its deadline and not finished. */
export const workLate = (t: WorkTask, now = Date.now()) => t.state !== 'done' && !!t.dueAt && new Date(t.dueAt).getTime() < now;

/** Finished on or before the deadline. */
export const workOnTime = (t: WorkTask) => !!t.doneAt && (!t.dueAt || t.doneAt <= t.dueAt);

/** May approve, send back, reopen or edit: the creator, Team Lead, Admin, or a role with Tasks · Edit. Same rule as the server. */
export const canCheckWork = (t: WorkTask, userId: string, level: RoleLevel, canEdit: boolean) =>
  t.createdBy === userId || level !== 'team' || canEdit;
