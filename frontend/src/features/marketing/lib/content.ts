import type { Content, ContentType, Format, MarketingPlan, Stage, StageKey } from '@/features/marketing/types';
import type { RoleLevel } from '@/shared/types/index';
import { addHours } from '@/shared/lib/dates';

export const FORMAT_LABEL: Record<Format, string> = { reel: 'Reel', poster: 'Poster', story: 'Story' };

export const CONTENT_TYPES: ContentType[] = [
  'General',
  'Promotional',
  'Offer',
  'Educational',
  'Brand Awareness',
  'Showcase',
  'Advertisement',
  'Festival',
];

export const DEFAULT_PILLARS = ['Product', 'Behind the scenes', 'Offers', 'Customer stories', 'Tips', 'Festival'];

/** Posters and stories are usually general posts (no shoot); reels usually need a shoot. */
export const defaultGeneralPost = (f: Format) => f !== 'reel';

export const STAGE_NAMES: Record<StageKey, string> = {
  script: 'Script',
  schedule: 'Shoot schedule',
  shoot: 'Shoot & upload',
  edit: 'Editing & approval',
  design: 'Design & approval',
  publish: 'Posting',
};

/** Who usually owns each stage (shown as the assignee label). */
export const STAGE_OWNER: Record<StageKey, string> = {
  script: 'Script writer',
  schedule: 'Shoot coordinator',
  shoot: 'Shoot team',
  edit: 'Editor',
  design: 'Designer',
  publish: 'Social Media Manager',
};

const EDIT_FLOW = ['Not started', 'In progress', 'Edited', 'Team correction', 'Corrected', 'Client approval', 'Completed'];

/** Status options of every stage, in order (SOP). */
export const STAGE_FLOW: Record<StageKey, string[]> = {
  script: ['Planning', 'Prepared', 'Update requested', 'Approved', 'Completed'],
  schedule: ['Deciding', 'Planned', 'Approved'],
  shoot: ['Not started', 'Shooting', 'Shoot completed', 'Uploaded', 'Checked'],
  edit: EDIT_FLOW,
  design: EDIT_FLOW,
  publish: ['Not prepared', 'Scheduled', 'Posted', 'Incomplete'],
};

/** The status that means the stage is finished. */
export const DONE_STATUS: Record<StageKey, string> = {
  script: 'Completed',
  schedule: 'Approved',
  shoot: 'Checked',
  edit: 'Completed',
  design: 'Completed',
  publish: 'Posted',
};

/** Statuses that need a written reason. */
export const REASON_STATUSES = ['Update requested', 'Team correction', 'Incomplete'];

export const isDone = (s: Stage) => s.status === DONE_STATUS[s.key] || s.status === 'Skipped';
export const isOpen = (s: Stage) => !isDone(s);
export const isStarted = (s: Stage) => s.status !== STAGE_FLOW[s.key][0];
/** True when the stage has reached `status` or a later one. */
export const reached = (s: Stage, status: string) => isDone(s) || STAGE_FLOW[s.key].indexOf(s.status) >= STAGE_FLOW[s.key].indexOf(status);

export const stageKeysFor = (format: Format, generalPost: boolean): StageKey[] => [
  'script',
  ...(generalPost ? [] : (['schedule', 'shoot'] as StageKey[])),
  format === 'poster' ? 'design' : 'edit',
  'publish',
];

// Default deadline: hours before the publish time.
const OFFSET_H: Record<StageKey, number> = { script: 168, schedule: 120, shoot: 96, edit: 48, design: 48, publish: 0 };

export const newStage = (key: StageKey, publishAt: string, managerId: string): Stage => ({
  key,
  name: STAGE_NAMES[key],
  status: STAGE_FLOW[key][0],
  assigneeIds: key === 'publish' && managerId ? [managerId] : [],
  plannedAt: addHours(publishAt, -OFFSET_H[key]),
  notes: '',
  history: [],
});

export const defaultStages = (format: Format, generalPost: boolean, publishAt: string, managerId: string): Stage[] =>
  stageKeysFor(format, generalPost).map((k) => newStage(k, publishAt, managerId));

/** Rebuild the stage list after format / General Post changes, keeping the work already done on stages that stay. */
export const syncStages = (old: Stage[], format: Format, generalPost: boolean, publishAt: string, managerId: string): Stage[] =>
  stageKeysFor(format, generalPost).map((k) => old.find((s) => s.key === k) ?? newStage(k, publishAt, managerId));

/** Everyone on a content item's team: the manager, the chosen team and anyone already assigned to a stage. */
export const contentTeamIds = (c: Content): string[] => [
  ...new Set([c.managerId, ...(c.teamIds ?? []), ...c.stages.flatMap((s) => s.assigneeIds)].filter(Boolean)),
];

export const advanceReceived = (p?: MarketingPlan) => !p || p.advance?.status === 'Received';

/** Why a stage can't move yet, or null when it can. Admin may override with a reason. */
export function lockReason(c: Content, s: Stage, plan?: MarketingPlan): string | null {
  if (!advanceReceived(plan)) return 'Waiting for the advance payment to be received';
  const i = c.stages.findIndex((x) => x.key === s.key);
  const prev = c.stages[i - 1];
  if (!prev) return null;
  // The shoot can be scheduled as soon as the script is approved.
  if (s.key === 'schedule') return reached(prev, 'Approved') ? null : 'Waiting for the script to be Approved';
  if (s.key === 'edit' || s.key === 'design') {
    if (prev.key === 'shoot') return isDone(prev) ? null : 'Waiting for the footage to be uploaded and checked';
    return isDone(prev) ? null : 'Waiting for the script to be Completed';
  }
  if (s.key === 'publish') return isDone(prev) ? null : 'Waiting for client approval and the file to be shared with the SMM';
  return isDone(prev) ? null : `Waiting for ${prev.name}`;
}

const lead = (level: RoleLevel) => level === 'admin' || level === 'lead';

/** Checks before a status change. Returns the reason it is not allowed yet, or null. */
export function statusBlocker(c: Content, s: Stage, to: string, level: RoleLevel): string | null {
  const flow = STAGE_FLOW[s.key];
  const past = (x: string) => flow.indexOf(to) >= flow.indexOf(x);
  switch (s.key) {
    case 'script':
      if (to !== 'Planning' && !s.script?.docLink?.trim()) return 'Add the script document link first.';
      if ((to === 'Approved' || to === 'Completed') && !lead(level) && !s.script?.approvedAt)
        return 'Only the Team Lead or Admin can approve a script.';
      return null;
    case 'schedule':
      if (to === 'Approved') {
        if (!s.plan?.personAvailable || !s.plan?.clientAvailable) return 'Tick both availabilities (cameraman and client) first.';
        if (!s.plan?.personName?.trim() && s.assigneeIds.length === 0) return 'Add the cameraman name first.';
      }
      return null;
    case 'shoot':
      if (past('Uploaded') && !s.capture?.driveLink?.trim()) return 'Save the Drive folder link first.';
      if (to === 'Checked' && !lead(level)) return 'Only the Team Lead or Admin can mark the footage as checked.';
      return null;
    case 'edit':
    case 'design':
      if (past('Edited') && !(s.work?.versions?.length ?? 0)) return 'Upload the edited file link (version 1) first.';
      if (to === 'Completed') {
        if (!(s.work?.client === 'Approved' || s.work?.client === 'No changes')) return 'Record the client approval first.';
        if (!s.work?.sharedWithSmmAt) return 'Share the final file with the Social Media Manager first.';
      }
      return null;
    case 'publish':
      if (to === 'Scheduled' && !c.publish.platforms?.length) return 'Choose the platform in the Publishing tab first.';
      if (to === 'Posted' && !c.publish.liveLink?.trim()) return 'Paste the live post link in the Publishing tab first.';
      return null;
  }
}

/** Fields the system sets itself; never accepted from the screen. */
export const SYSTEM_FIELDS = {
  script: ['approvedBy', 'approvedAt'],
  capture: ['uploadedBy', 'uploadedAt', 'checkedBy', 'checkedAt'],
  work: ['versions', 'corrections', 'clientAt', 'sharedWithSmmAt'],
} as const;

/** Suggested Drive folder: Nexo Footage / Client / dd-mm-yy. */
export const folderSuggestion = (client: string, at: string) => {
  const [y, m, d] = at.slice(0, 10).split('-');
  return `Nexo Footage / ${client} / ${d}-${m}-${y?.slice(2)}`;
};
