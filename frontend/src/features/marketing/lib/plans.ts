import { Content, Format, MarketingPlan, PlanStatus } from '@/features/marketing/types';
import { DONE, isStarted } from '@/features/marketing/lib/content';
import { today } from '@/shared/lib/dates';
import { adsTotals } from './payments';

export const planStatus = (p: MarketingPlan): PlanStatus => (p.status === 'Active' && p.endDate < today() ? 'Completed' : p.status);

export const clientMarketingActive = (clientId: string, plans: MarketingPlan[]) =>
  plans.some((p) => p.clientId === clientId && planStatus(p) === 'Active');

export interface Counter {
  total: number;
  planned: number;
  inProgress: number;
  approved: number;
  scheduled: number;
  /** Only Posted counts as delivered. */
  done: number;
}

/** Deliverable counters for one format. A script is never a video, an edit is never a post, a scheduled post is not posted. */
export const formatCounter = (items: Content[], total: number): Counter => {
  const approved = (c: Content) => c.stages.some((s) => (s.key === 'edit' || s.key === 'design') && s.status === DONE);
  return {
    total,
    planned: items.length,
    inProgress: items.filter((c) => c.publish.status !== 'Posted' && c.stages.some(isStarted) && !approved(c)).length,
    approved: items.filter((c) => approved(c) && c.publish.status !== 'Posted').length,
    scheduled: items.filter((c) => c.publish.status === 'Scheduled').length,
    done: items.filter((c) => c.publish.status === 'Posted').length,
  };
};

export const planQuota = (p: MarketingPlan, contents: Content[]) => {
  const mine = contents.filter((c) => c.planId === p.id);
  const of = (f: Format) => mine.filter((c) => c.format === f);
  // Every run of every ad counts: earlier runs and the current one.
  const adsUsed = mine.reduce((s, c) => s + adsTotals(c).spent, 0);
  const adsPlanned = mine.reduce((s, c) => s + adsTotals(c).amount, 0);
  return {
    reels: formatCounter(of('reel'), p.reels),
    posts: formatCounter(of('poster'), p.posts),
    stories: formatCounter(of('story'), p.stories),
    adsUsed,
    adsPlanned,
  };
};

export const planTotal = (p: Pick<MarketingPlan, 'totalCost' | 'adsAmount'>) => (p.totalCost || 0) + (p.adsAmount || 0);

export const planLabel = (p: MarketingPlan) => `${p.type} plan${p.type === 'Custom' ? ' (Custom)' : ''}`;
