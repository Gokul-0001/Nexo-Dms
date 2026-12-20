import { AdsStatus, LeadStatus, Platform, StageKey, Weekday } from '@/features/marketing/types';

export const REMINDERS = ['At publish time', '1 hour before', '3 hours before', '1 day before', '2 days before'];

export const LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

export const ADS_STATUSES: AdsStatus[] = ['Not started', 'Set up', 'Running', 'Paused', 'Completed'];

/** Where Meta Ads can go from each status. Completed needs the results (leads, spend). */
export const ADS_NEXT: Record<AdsStatus, AdsStatus[]> = {
  'Not started': ['Set up'],
  'Set up': ['Running'],
  Running: ['Paused', 'Completed'],
  Paused: ['Running', 'Completed'],
  Completed: [],
};

export const PLATFORMS: Platform[] = ['Instagram', 'Facebook', 'YouTube', 'Other'];

export const DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Stages a member can be assigned to. */
export const STAGE_OPTS: [StageKey, string][] = [
  ['script', 'Script'],
  ['shoot', 'Shoot'],
  ['edit', 'Editing'],
  ['design', 'Design'],
  ['publish', 'Posting'],
];
