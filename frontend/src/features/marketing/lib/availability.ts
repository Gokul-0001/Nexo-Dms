import { Content } from '@/features/marketing/types';
import { isDone } from '@/features/marketing/lib/content';
import { Member } from '@/shared/types/index';
import { dayOf } from '@/shared/lib/dates';

export function memberBusy(m: Member, stageKey: string, plannedAt: string, contentId: string, all: Content[]): string | null {
  const day = dayOf(plannedAt);
  if (m.unavailable.includes(day)) return 'Marked unavailable';
  if (stageKey === 'shoot') {
    const clash = all.find(
      (c) =>
        c.id !== contentId &&
        c.stages.some((s) => s.key === 'shoot' && !isDone(s) && dayOf(s.plannedAt) === day && s.assigneeIds.includes(m.id)),
    );
    if (clash) return `Booked: ${clash.name}`;
  }
  return null;
}
