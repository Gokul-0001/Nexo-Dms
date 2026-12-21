import type { Content, ContentType, Format, MarketingPlan, Stage, StageEvent, StageKey } from '@/features/marketing/types';
import type { RoleLevel } from '@/shared/types/index';
import { addHours } from '@/shared/lib/dates';
import { advanceReceived } from './payments';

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
  shoot: 'Shoot',
  edit: 'Editing',
  design: 'Design',
  publish: 'Posting',
};

/** Who usually owns each stage (shown as the assignee label). */
export const STAGE_OWNER: Record<StageKey, string> = {
  script: 'Script writer',
  shoot: 'Cameraman / shoot team',
  edit: 'Editor',
  design: 'Designer',
  publish: 'Social Media Manager',
};

export const DONE = 'Completed';
export const NOT_STARTED = 'Not started';

/** The steps of every stage, in order. Every stage starts at Not started and ends at Completed. */
export const STAGE_FLOW: Record<StageKey, string[]> = {
  script: [NOT_STARTED, 'Writing', 'Team review', 'Client review', DONE],
  shoot: [NOT_STARTED, 'Planning', 'Ready to shoot', 'Shooting', 'Files uploaded', DONE],
  edit: [NOT_STARTED, 'Editing', 'Team review', 'Client review', DONE],
  design: [NOT_STARTED, 'Designing', 'Team review', 'Client review', DONE],
  publish: [NOT_STARTED, 'Preparing', 'Scheduled', DONE],
};

/** What each step means, shown under the progress bar. */
export const STEP_HINT: Record<string, string> = {
  [NOT_STARTED]: 'Not started yet.',
  Writing: 'The script is being written. Add the script document link.',
  Editing: 'The video is being edited. Upload each draft as a new version.',
  Designing: 'The poster is being designed. Upload each draft as a new version.',
  'Team review': 'The Team Lead checks it, then approves it or asks for changes.',
  'Client review': 'Sent to the client. Record their approval, or the changes they asked for.',
  Planning: 'Fix the date, place and cameraman, and confirm everyone and everything is available.',
  'Ready to shoot': 'Everything is confirmed. Start the shoot on the day, or reschedule if something changes.',
  Shooting: 'Shooting now. Upload the footage to Drive and save the folder link.',
  'Files uploaded': 'Footage is on Drive. The Team Lead checks it.',
  Preparing: 'Write the caption and hashtags and choose the platforms.',
  Scheduled: 'Scheduled on the platform. Mark it posted with the live link.',
  [DONE]: 'This stage is finished.',
};

/** A button that moves a stage to another step. Send-backs need a reason and are counted as rounds. */
export interface StageAction {
  id: string;
  label: string;
  from: string;
  to: string;
  back?: StageEvent['back'];
  /** Only the Team Lead or Admin can press it. */
  lead?: boolean;
  /** Short line under the button. */
  hint?: string;
}

const reviewFlow = (work: string, start: string, thing: string): StageAction[] => [
  { id: 'start', label: start, from: NOT_STARTED, to: work },
  { id: 'submit', label: 'Send for team review', from: work, to: 'Team review' },
  { id: 'teamOk', label: 'Team approved · send to client', from: 'Team review', to: 'Client review', lead: true },
  { id: 'teamBack', label: 'Team asks changes', from: 'Team review', to: work, back: 'team', lead: true },
  { id: 'clientOk', label: 'Client approved', from: 'Client review', to: DONE, hint: `Completes the ${thing}.` },
  { id: 'clientBack', label: 'Client asks changes', from: 'Client review', to: work, back: 'client' },
];

/** Every button of every stage. Only the ones whose `from` is the current step are shown. */
export const STAGE_ACTIONS: Record<StageKey, StageAction[]> = {
  script: reviewFlow('Writing', 'Start writing', 'script'),
  edit: [...reviewFlow('Editing', 'Start editing', 'edit')].map((a) =>
    a.id === 'clientOk' ? { ...a, hint: 'Completes editing and shares the final file with the Social Media Manager.' } : a,
  ),
  design: [...reviewFlow('Designing', 'Start designing', 'design')].map((a) =>
    a.id === 'clientOk' ? { ...a, hint: 'Completes the design and shares the final file with the Social Media Manager.' } : a,
  ),
  shoot: [
    { id: 'start', label: 'Start planning', from: NOT_STARTED, to: 'Planning' },
    { id: 'ready', label: 'Confirm shoot plan', from: 'Planning', to: 'Ready to shoot' },
    { id: 'notReady', label: 'Not ready · reschedule', from: 'Ready to shoot', to: 'Planning', back: 'reschedule' },
    { id: 'shoot', label: 'Start shoot', from: 'Ready to shoot', to: 'Shooting' },
    { id: 'upload', label: 'Footage uploaded', from: 'Shooting', to: 'Files uploaded' },
    { id: 'check', label: 'Footage checked', from: 'Files uploaded', to: DONE, lead: true, hint: 'Completes the shoot.' },
    { id: 'fix', label: 'Footage has problems', from: 'Files uploaded', to: 'Shooting', back: 'fix', lead: true },
  ],
  publish: [
    { id: 'start', label: 'Start preparing', from: NOT_STARTED, to: 'Preparing' },
    { id: 'schedule', label: 'Mark scheduled', from: 'Preparing', to: 'Scheduled', hint: 'For posts scheduled on the platform.' },
    { id: 'postNow', label: 'Mark posted', from: 'Preparing', to: DONE, hint: 'Posted directly, without scheduling.' },
    { id: 'post', label: 'Mark posted', from: 'Scheduled', to: DONE },
    { id: 'unschedule', label: 'Back to preparing', from: 'Scheduled', to: 'Preparing', back: 'reschedule' },
  ],
};

/** Admin only: reopen a finished stage at its last step. */
export const reopenAction = (key: StageKey): StageAction => {
  const flow = STAGE_FLOW[key];
  return { id: 'reopen', label: 'Reopen', from: DONE, to: flow[flow.length - 2], back: 'reopen', lead: true };
};

/** Posting progress for lists: the Posting stage's step, with Completed shown as Posted. */
export const postingStatus = (c: Content) => {
  const s = c.stages.find((x) => x.key === 'publish');
  return !s ? c.publish.status : s.status === DONE ? 'Posted' : s.status;
};

export const isDone = (s: Stage) => s.status === DONE || s.status === 'Skipped';
export const isOpen = (s: Stage) => !isDone(s);
export const isStarted = (s: Stage) => s.status !== NOT_STARTED;
/** True when the stage has reached `status` or a later step. */
export const reached = (s: Stage, status: string) => isDone(s) || STAGE_FLOW[s.key].indexOf(s.status) >= STAGE_FLOW[s.key].indexOf(status);
/** Step number (1-based) and total, for "Step 2 of 5". */
export const stepOf = (s: Stage) => ({ no: Math.max(0, STAGE_FLOW[s.key].indexOf(s.status)) + 1, total: STAGE_FLOW[s.key].length });

/** The buttons available right now for a stage (Admin also gets Reopen on a finished stage). */
export const actionsFor = (s: Stage, level: RoleLevel): StageAction[] => [
  ...STAGE_ACTIONS[s.key].filter((a) => a.from === s.status),
  ...(s.status === DONE && level === 'admin' ? [reopenAction(s.key)] : []),
];

export const findAction = (key: StageKey, id: string) =>
  id === 'reopen' ? reopenAction(key) : STAGE_ACTIONS[key].find((a) => a.id === id);

/** How many times the stage was sent back, by kind. */
export const roundsOf = (s: Stage) => {
  const n = (k: StageEvent['back']) => s.history.filter((h) => h.back === k).length;
  return { team: n('team'), client: n('client'), reschedule: n('reschedule'), fix: n('fix') };
};

export const stageKeysFor = (format: Format, generalPost: boolean): StageKey[] => [
  'script',
  ...(generalPost ? [] : (['shoot'] as StageKey[])),
  format === 'poster' ? 'design' : 'edit',
  'publish',
];

// Default deadline: hours before the publish time.
const OFFSET_H: Record<StageKey, number> = { script: 168, shoot: 96, edit: 48, design: 48, publish: 0 };

export const newStage = (key: StageKey, publishAt: string, managerId: string): Stage => ({
  key,
  name: STAGE_NAMES[key],
  status: NOT_STARTED,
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

export { advanceReceived };

/** Why a stage can't start yet, or null when it can. Admin may override with a reason. */
export function lockReason(c: Content, s: Stage, plan?: MarketingPlan): string | null {
  if (!advanceReceived(plan)) return 'Waiting for the advance payment to be received';
  const i = c.stages.findIndex((x) => x.key === s.key);
  const prev = c.stages[i - 1];
  if (!prev || isDone(prev)) return null;
  return `Waiting for ${prev.name} to be Completed`;
}

const lead = (level: RoleLevel) => level === 'admin' || level === 'lead';

export type Need = { label: string; ok: boolean };

/** What must be filled in before a button can be pressed. Shown as a checklist next to the button. */
export function needsFor(c: Content, s: Stage, a: StageAction): Need[] {
  const n = (label: string, ok: boolean): Need => ({ label, ok });
  const p = s.plan;
  switch (`${s.key}:${a.id}`) {
    case 'script:submit':
      return [n('Script document link saved', !!s.script?.docLink?.trim())];
    case 'shoot:ready':
      return [
        n('Location', !!p?.location?.trim()),
        n('Cameraman name', !!p?.personName?.trim() || s.assigneeIds.length > 0),
        n('Cameraman available', !!p?.personAvailable),
        n('Client available', !!p?.clientAvailable),
        n('Equipment available, or the reason why not', !!p?.equipmentAvailable || !!p?.equipmentNote?.trim()),
      ];
    case 'shoot:upload':
      return [n('Drive folder link saved', !!s.capture?.driveLink?.trim())];
    case 'edit:submit':
    case 'design:submit':
      return [n('Edited file uploaded (at least version 1)', (s.work?.versions?.length ?? 0) > 0)];
    case 'publish:schedule':
      return [n('Platform chosen (Publishing tab)', !!c.publish.platforms?.length), n('Caption written', !!c.publish.caption?.trim())];
    case 'publish:post':
    case 'publish:postNow':
      return [
        n('Platform chosen (Publishing tab)', !!c.publish.platforms?.length),
        n('Live post link saved', !!c.publish.liveLink?.trim()),
      ];
    default:
      return [];
  }
}

/**
 * Who may change a stage's status: the content manager (chosen when the content is created), the Team Lead and Admin.
 * The people doing the work update their task instead (start, submit, report a problem).
 */
export const canChangeStatus = (c: Content, userId: string, level: RoleLevel) => lead(level) || c.managerId === userId;

/** Who may press a button, in words. */
export const whoCan = (a: StageAction) => (a.lead ? 'Team Lead or Admin' : 'Content manager, Team Lead or Admin');

// ---- Tasks: one stage given to a person ----

/** Where a task is, for the person doing it. */
export type TaskState = 'todo' | 'working' | 'changes' | 'submitted' | 'blocked' | 'done';

export const TASK_LABEL: Record<TaskState, string> = {
  todo: 'To do',
  working: 'Working',
  changes: 'Changes requested',
  submitted: 'Submitted',
  blocked: 'Problem reported',
  done: 'Done',
};

/** Badge colours for each task state. */
export const TASK_TONE: Record<TaskState, string> = {
  todo: 'bg-muted text-muted-foreground',
  working: 'bg-primary/15 text-primary',
  changes: 'bg-danger/15 text-danger',
  submitted: 'bg-warning/15 text-warning',
  blocked: 'bg-danger/15 text-danger',
  done: 'bg-success/15 text-success',
};

/** Steps where the work is out of the worker's hands: being checked, with the client, or scheduled. */
export const WAITING_STEPS = ['Team review', 'Client review', 'Files uploaded', 'Scheduled'];

export function taskStateOf(s: Stage): TaskState {
  if (isDone(s)) return 'done';
  if (s.task?.state === 'blocked') return 'blocked';
  if (s.task?.state === 'changes') return 'changes';
  if (s.task?.state === 'submitted' || WAITING_STEPS.includes(s.status)) return 'submitted';
  if (s.status === NOT_STARTED) return 'todo';
  return 'working';
}

/** Who has a submitted task now, in words. */
export const waitingOn = (s: Stage) =>
  s.status === 'Client review' ? 'With the client' : s.status === 'Scheduled' ? 'Scheduled to post' : 'With the Team Lead';

/** What must be filled in before the worker can submit: the needs of the next forward step. */
export function submitNeeds(c: Content, s: Stage): Need[] {
  const a = STAGE_ACTIONS[s.key].find((x) => x.from === s.status && !x.back);
  return a ? needsFor(c, s, a) : [];
}

/** Was a finished task finished by its deadline? */
export const onTime = (s: Stage) => !!s.actualAt && (!s.plannedAt || s.actualAt <= s.plannedAt);

/** Why a button can't be pressed yet (role or missing details), or null. The server checks the same thing. */
export function actionBlocker(c: Content, s: Stage, a: StageAction, level: RoleLevel, userId?: string): string | null {
  if (a.lead && !lead(level)) return `Only the Team Lead or Admin can do "${a.label}".`;
  if (userId != null && !canChangeStatus(c, userId, level))
    return `Only the content manager, the Team Lead or Admin can change the status of ${s.name}.`;
  const missing = needsFor(c, s, a).filter((x) => !x.ok);
  return missing.length ? `Fill in first: ${missing.map((x) => x.label.toLowerCase()).join(', ')}.` : null;
}

/** Fields the system sets itself; never accepted from the screen. */
export const SYSTEM_FIELDS = {
  script: ['approvedBy', 'approvedAt'],
  capture: ['uploadedBy', 'uploadedAt', 'checkedBy', 'checkedAt'],
  work: ['versions', 'corrections', 'client', 'clientNote', 'clientAt', 'sharedWithSmmAt'],
} as const;

/** Suggested Drive folder: Nexo Footage / Client / dd-mm-yy. */
export const folderSuggestion = (client: string, at: string) => {
  const [y, m, d] = at.slice(0, 10).split('-');
  return `Nexo Footage / ${client} / ${d}-${m}-${y?.slice(2)}`;
};

/** What is planned for a content on one day (YYYY-MM-DD): each stage whose deadline falls on it, and the posting. */
export const plannedOn = (c: Content, day: string): { label: string; done: boolean; key: StageKey }[] => {
  const items = c.stages
    .filter((s) => s.status !== 'Skipped' && s.plannedAt?.slice(0, 10) === day)
    .map((s) => ({ label: s.name, done: isDone(s), key: s.key }));
  if (!items.some((x) => x.key === 'publish') && c.publish.scheduledAt.slice(0, 10) === day)
    items.push({ label: STAGE_NAMES.publish, done: c.publish.status === 'Posted', key: 'publish' });
  return items;
};
