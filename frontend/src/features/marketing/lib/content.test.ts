import { describe, expect, it } from 'vitest';
import { lockReason, stageKeysFor, statusBlocker } from './content';
import { formatCounter } from './plans';
import type { Content, MarketingPlan, Stage, StageKey } from '../types';

const stage = (key: StageKey, status: string, over: Partial<Stage> = {}): Stage => ({
  key,
  name: key,
  status,
  assigneeIds: [],
  plannedAt: '2026-12-20T10:00',
  notes: '',
  history: [],
  ...over,
});
const content = (stages: Stage[], publish: Partial<Content['publish']> = {}) =>
  ({
    id: 'c',
    format: 'reel',
    stages,
    publish: { scheduledAt: '', reminder: '', status: 'Not prepared', changes: [], ...publish },
  }) as unknown as Content;
const plan = (advance: 'Pending' | 'Received') => ({ advance: { status: advance } }) as unknown as MarketingPlan;

describe('stageKeysFor', () => {
  it('a reel goes through the shoot stages', () => {
    expect(stageKeysFor('reel', false)).toEqual(['script', 'schedule', 'shoot', 'edit', 'publish']);
  });
  it('a General Post skips the shoot; a poster is designed', () => {
    expect(stageKeysFor('poster', true)).toEqual(['script', 'design', 'publish']);
  });
});

describe('lockReason', () => {
  const c = content([stage('script', 'Prepared'), stage('schedule', 'Deciding'), stage('shoot', 'Not started')]);
  it('everything waits for the advance payment', () => {
    expect(lockReason(c, c.stages[0], plan('Pending'))).toMatch(/advance/);
    expect(lockReason(c, c.stages[0], plan('Received'))).toBeNull();
  });
  it('the shoot is scheduled only after the script is approved', () => {
    expect(lockReason(c, c.stages[1], plan('Received'))).toMatch(/Approved/);
    const ok = content([stage('script', 'Approved'), stage('schedule', 'Deciding')]);
    expect(lockReason(ok, ok.stages[1], plan('Received'))).toBeNull();
  });
});

describe('statusBlocker', () => {
  it('only the Team Lead or Admin approves a script', () => {
    const s = stage('script', 'Prepared', { script: { text: '', docLink: 'https://docs.google.com/d/x', refLinks: '' } });
    const c = content([s]);
    expect(statusBlocker(c, s, 'Approved', 'team')).toMatch(/Team Lead/);
    expect(statusBlocker(c, s, 'Approved', 'lead')).toBeNull();
  });
  it('footage needs the Drive link before Uploaded', () => {
    const s = stage('shoot', 'Shoot completed');
    expect(statusBlocker(content([s]), s, 'Uploaded', 'admin')).toMatch(/Drive/);
  });
  it('Posted needs the live link', () => {
    const s = stage('publish', 'Scheduled');
    expect(statusBlocker(content([s]), s, 'Posted', 'admin')).toMatch(/live/);
    expect(statusBlocker(content([s], { liveLink: 'https://instagram.com/p/x' }), s, 'Posted', 'admin')).toBeNull();
  });
});

describe('formatCounter', () => {
  it('only Posted counts as delivered', () => {
    const items = [
      content([stage('script', 'Completed'), stage('edit', 'Completed')], { status: 'Scheduled' }),
      content([stage('script', 'Completed'), stage('edit', 'Completed')], { status: 'Posted' }),
      content([stage('script', 'Planning')]),
    ];
    const k = formatCounter(items, 6);
    expect(k).toMatchObject({ total: 6, planned: 3, approved: 1, scheduled: 1, done: 1 });
  });
});
