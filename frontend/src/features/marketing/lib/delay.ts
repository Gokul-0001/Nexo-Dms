import { Content, Stage } from '@/features/marketing/types';
import { isDone } from '@/features/marketing/lib/content';

export const GRACE_MS = 30 * 6e4; // < 30 min is not shown as delay

/** Delay of a stage in ms (positive = late). Finished stages: completed - deadline. Open stages: now - deadline. */
export const stageDelay = (s: Stage, now = Date.now()) => {
  if (s.status === 'Skipped') return 0;
  const planned = new Date(s.plannedAt).getTime();
  if (isDone(s)) return s.actualAt ? new Date(s.actualAt).getTime() - planned : 0;
  return now - planned;
};

export const isStageLate = (s: Stage, now = Date.now()) => !isDone(s) && stageDelay(s, now) > GRACE_MS;

export const lateStages = (c: Content, now = Date.now()) => c.stages.filter((s) => isStageLate(s, now));

export const isPublishLate = (c: Content, now = Date.now()) =>
  c.publish.status !== 'Posted' && new Date(c.publish.scheduledAt).getTime() + GRACE_MS < now;

export const isDelayed = (c: Content, now = Date.now()) => lateStages(c, now).length > 0 || isPublishLate(c, now);

export const publishDelay = (c: Content) =>
  c.publish.postedAt
    ? new Date(c.publish.postedAt).getTime() - new Date(c.publish.scheduledAt).getTime()
    : Date.now() - new Date(c.publish.scheduledAt).getTime();

export const currentStage = (c: Content) => c.stages.find((s) => !isDone(s)) ?? c.stages[c.stages.length - 1];

export const contentDone = (c: Content) => c.stages.every(isDone);
