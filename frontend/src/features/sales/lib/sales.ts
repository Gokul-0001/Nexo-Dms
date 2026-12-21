import type { Meeting, SalesLead } from '../types';
import { OPEN_STATUSES } from '../constants';

/** Open lead whose follow-up day is today or already gone by. */
export const followUpDue = (l: SalesLead, day: string) => OPEN_STATUSES.includes(l.status) && !!l.nextFollowUp && l.nextFollowUp <= day;

/** When the meeting ends, in ms. */
export const meetingEnd = (m: Meeting) => new Date(m.at).getTime() + m.duration * 60_000;

/** Scheduled but its end time has passed: someone should mark it Completed or Missed. */
export const needsUpdate = (m: Meeting, now: number) => m.status === 'Scheduled' && meetingEnd(m) < now;

/** Who the meeting is with, as one line. */
export const withText = (m: Meeting, leadName: (id?: string) => string, clientName: (id?: string) => string) =>
  m.with === 'lead'
    ? `Lead · ${leadName(m.leadId)}`
    : m.with === 'client'
      ? `Client · ${clientName(m.clientId)}`
      : m.with === 'team'
        ? 'Our team'
        : m.contactName || 'Outside contact';

/** Team members see meetings they created or take part in; Team Lead and Admin see all. */
export const canSeeMeeting = (m: Meeting, userId: string, isLead: boolean) =>
  isLead || m.createdBy === userId || m.attendeeIds.includes(userId);
