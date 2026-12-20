import type { AdsStatus, Content, Stage, StageEvent } from '@/features/marketing/types';
import { NOT_STARTED, STAGE_FLOW, STAGE_NAMES } from '@/features/marketing/lib/content';

/**
 * Bring content saved by an older version onto the current stage steps (Not started → … → Completed).
 * Safe to run on every load: a stage already on a known step is left as it is.
 */

type OldStage = Omit<Stage, 'key'> & { key: string };

const SCRIPT: Record<string, string> = {
  Planning: NOT_STARTED,
  Prepared: 'Team review',
  'Update requested': 'Writing',
  Approved: 'Client review',
};
const EDIT: Record<string, string> = {
  'In progress': 'Editing',
  Edited: 'Team review',
  'Team correction': 'Editing',
  Corrected: 'Team review',
  'Client approval': 'Client review',
};
const SHOOT: Record<string, string> = {
  Shooting: 'Shooting',
  'Shoot completed': 'Shooting',
  Uploaded: 'Files uploaded',
  Checked: 'Completed',
};
const PUBLISH: Record<string, string> = { 'Not prepared': NOT_STARTED, Posted: 'Completed', Incomplete: 'Preparing' };
const ADS: Record<string, AdsStatus> = { 'Not done': 'Not started', 'Ads active': 'Running', 'Ads stopped': 'Completed' };

const known = (s: OldStage) => s.status === 'Skipped' || (STAGE_FLOW[s.key as Stage['key']] ?? []).includes(s.status);

const byTime = (a: StageEvent, b: StageEvent) => a.at.localeCompare(b.at);

/** Old Shoot schedule + Shoot & upload become one Shoot stage. */
function mergeShoot(schedule: OldStage | undefined, shoot: OldStage | undefined): Stage {
  const base = (shoot ?? schedule)!;
  let status = shoot ? (SHOOT[shoot.status] ?? shoot.status) : NOT_STARTED;
  if (shoot?.status === 'Skipped' || schedule?.status === 'Skipped') status = 'Skipped';
  else if (!STAGE_FLOW.shoot.includes(status) || status === NOT_STARTED) {
    // Shooting hasn't begun: take the step from the old schedule stage.
    const sc = schedule?.status;
    status =
      sc === 'Approved' ? 'Ready to shoot' : sc === 'Planned' || (sc === 'Deciding' && schedule!.history.length) ? 'Planning' : NOT_STARTED;
  }
  return {
    ...(base as Stage),
    key: 'shoot',
    name: STAGE_NAMES.shoot,
    status,
    assigneeIds: [...new Set([...(schedule?.assigneeIds ?? []), ...(shoot?.assigneeIds ?? [])])],
    plannedAt: shoot?.plannedAt ?? base.plannedAt,
    actualAt: status === 'Completed' ? shoot?.actualAt : undefined,
    notes: [schedule?.notes, shoot?.notes].filter(Boolean).join(' · '),
    history: [...(schedule?.history ?? []), ...(shoot?.history ?? [])].sort(byTime),
    plan: schedule?.plan ?? shoot?.plan,
    capture: shoot?.capture,
  };
}

function upgradeStage(s: OldStage, c: Content): Stage {
  if (known(s)) return { ...(s as Stage), name: STAGE_NAMES[s.key as Stage['key']] };
  let status = s.status;
  if (s.key === 'script') status = SCRIPT[status] ?? (status === 'Completed' ? status : NOT_STARTED);
  if (s.key === 'script' && status === NOT_STARTED && s.script?.docLink) status = 'Writing';
  if (s.key === 'edit' || s.key === 'design') {
    status = EDIT[status] ?? NOT_STARTED;
    if (s.key === 'design' && status === 'Editing') status = 'Designing';
  }
  if (s.key === 'publish') {
    status = PUBLISH[status] ?? status;
    if (status === NOT_STARTED && c.publish.platforms?.length) status = 'Preparing';
  }
  const key = s.key as Stage['key'];
  if (!STAGE_FLOW[key]?.includes(status)) status = NOT_STARTED;
  return { ...(s as Stage), status, name: STAGE_NAMES[key], actualAt: status === 'Completed' ? s.actualAt : undefined };
}

export function upgradeContent(c: Content): Content {
  const old = c.stages as unknown as OldStage[];
  const schedule = old.find((s) => s.key === 'schedule');
  const stages: Stage[] = [];
  for (const s of old) {
    if (s.key === 'schedule') continue;
    if (s.key === 'shoot') stages.push(schedule ? mergeShoot(schedule, s) : upgradeStage(s, c));
    else stages.push(upgradeStage(s, c));
  }
  // A schedule stage without a shoot stage (shouldn't happen) still becomes the Shoot stage.
  if (schedule && !old.some((s) => s.key === 'shoot')) stages.splice(1, 0, mergeShoot(schedule, undefined));
  c.stages = stages;
  if (ADS[c.ads.status]) c.ads.status = ADS[c.ads.status];
  if (c.ads.enabled && c.ads.status === 'Not started' && c.ads.amount > 0) c.ads.status = 'Set up';
  const pub = stages.find((s) => s.key === 'publish');
  if (pub) c.publish.status = pub.status === 'Completed' ? 'Posted' : pub.status === 'Scheduled' ? 'Scheduled' : 'Not prepared';
  return c;
}
