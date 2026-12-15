import { AdsStatus, LeadStatus, Platform, StageKey, Weekday } from '@/features/marketing/types';

export const REMINDERS = ['At publish time', '1 hour before', '3 hours before', '1 day before', '2 days before'];

export const LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

export const ADS_STATUSES: AdsStatus[] = ['Not done', 'Set up', 'Ads active', 'Ads stopped'];

export const PLATFORMS: Platform[] = ['Instagram', 'Facebook', 'YouTube', 'Other'];

export const DAYS: Weekday[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Stages a member can be assigned to. */
export const STAGE_OPTS: [StageKey, string][] = [
  ['script', 'Script'],
  ['schedule', 'Shoot schedule'],
  ['shoot', 'Shoot & upload'],
  ['edit', 'Editing'],
  ['design', 'Design'],
  ['publish', 'Posting'],
];
