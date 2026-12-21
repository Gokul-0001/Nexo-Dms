import { describe, expect, it } from 'vitest';
import {
  STAGE_ACTIONS,
  STAGE_FLOW,
  actionBlocker,
  canChangeStatus,
  onTime,
  taskStateOf,
  actionsFor,
  findAction,
  lockReason,
  needsFor,
  roundsOf,
  stageKeysFor,
} from './content';
import { formatCounter } from './plans';
import type { Content, MarketingPlan, Stage, StageEvent, StageKey } from '../types';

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
const plan = (advance: 'Pending' | 'Received') =>
  ({ payments: advance === 'Received' ? [{ id: 'x', kind: 'advance', amount: 5000 }] : [] }) as unknown as MarketingPlan;

describe('stageKeysFor', () => {
  it('a reel goes through one Shoot stage', () => {
    expect(stageKeysFor('reel', false)).toEqual(['script', 'shoot', 'edit', 'publish']);
  });
  it('a General Post skips the shoot; a poster is designed', () => {
    expect(stageKeysFor('poster', true)).toEqual(['script', 'design', 'publish']);
  });
});

describe('STAGE_FLOW', () => {
  it('every stage starts at Not started and ends at Completed', () => {
    for (const flow of Object.values(STAGE_FLOW)) {
      expect(flow[0]).toBe('Not started');
      expect(flow.at(-1)).toBe('Completed');
    }
  });
  it('every button moves between steps of its own stage', () => {
    for (const [key, list] of Object.entries(STAGE_ACTIONS)) {
      const flow = STAGE_FLOW[key as StageKey];
      for (const a of list) {
        expect(flow).toContain(a.from);
        expect(flow).toContain(a.to);
      }
    }
  });
});

describe('lockReason', () => {
  const c = content([stage('script', 'Client review'), stage('shoot', 'Not started')]);
  it('everything waits for the advance payment', () => {
    expect(lockReason(c, c.stages[0], plan('Pending'))).toMatch(/advance/);
    expect(lockReason(c, c.stages[0], plan('Received'))).toBeNull();
  });
  it('the shoot waits for the script to be Completed', () => {
    expect(lockReason(c, c.stages[1], plan('Received'))).toMatch(/script to be Completed/i);
    const ok = content([stage('script', 'Completed'), stage('shoot', 'Not started')]);
    expect(lockReason(ok, ok.stages[1], plan('Received'))).toBeNull();
  });
});

describe('actions', () => {
  const act = (key: StageKey, id: string) => findAction(key, id)!;
  it('only the buttons of the current step are shown', () => {
    expect(actionsFor(stage('script', 'Team review'), 'lead').map((a) => a.id)).toEqual(['teamOk', 'teamBack']);
    expect(actionsFor(stage('publish', 'Preparing'), 'team').map((a) => a.id)).toEqual(['schedule', 'postNow']);
  });
  it('only Admin can reopen a finished stage', () => {
    expect(actionsFor(stage('edit', 'Completed'), 'lead')).toEqual([]);
    expect(actionsFor(stage('edit', 'Completed'), 'admin').map((a) => a.to)).toEqual(['Client review']);
  });
  it('only the Team Lead or Admin approves in team review', () => {
    const s = stage('script', 'Team review');
    expect(actionBlocker(content([s]), s, act('script', 'teamOk'), 'team')).toMatch(/Team Lead/);
    expect(actionBlocker(content([s]), s, act('script', 'teamOk'), 'lead')).toBeNull();
  });
  it('the script needs its document link before review', () => {
    const s = stage('script', 'Writing');
    expect(actionBlocker(content([s]), s, act('script', 'submit'), 'admin')).toMatch(/script document link/);
    const ok = stage('script', 'Writing', { script: { text: '', docLink: 'https://docs.google.com/d/x', refLinks: '' } });
    expect(actionBlocker(content([ok]), ok, act('script', 'submit'), 'team')).toBeNull();
  });
  it('the shoot plan must be complete before it is confirmed', () => {
    const s = stage('shoot', 'Planning', {
      plan: {
        location: 'Studio',
        personName: 'Karan',
        personAvailable: true,
        clientAvailable: true,
        equipmentAvailable: false,
        equipmentNote: '',
      } as Stage['plan'],
    });
    expect(
      needsFor(content([s]), s, act('shoot', 'ready'))
        .filter((n) => !n.ok)
        .map((n) => n.label),
    ).toEqual(['Equipment available, or the reason why not']);
  });
  it('Mark posted needs the live link', () => {
    const s = stage('publish', 'Scheduled');
    const c = content([s], { platforms: ['Instagram'] });
    expect(actionBlocker(c, s, act('publish', 'post'), 'admin')).toMatch(/live post link/);
    expect(
      actionBlocker(content([s], { platforms: ['Instagram'], liveLink: 'https://instagram.com/p/x' }), s, act('publish', 'post'), 'admin'),
    ).toBeNull();
  });
  it('send-backs are counted as rounds', () => {
    const ev = (back: StageEvent['back']) => ({ at: '', from: '', type: 'Status' as const, reason: 'x', back });
    const s = stage('edit', 'Editing', { history: [ev('team'), ev('client'), ev('team')] });
    expect(roundsOf(s)).toMatchObject({ team: 2, client: 1 });
  });
});

describe('formatCounter', () => {
  it('only Posted counts as delivered', () => {
    const items = [
      content([stage('script', 'Completed'), stage('edit', 'Completed')], { status: 'Scheduled' }),
      content([stage('script', 'Completed'), stage('edit', 'Completed')], { status: 'Posted' }),
      content([stage('script', 'Writing')]),
    ];
    const k = formatCounter(items, 6);
    expect(k).toMatchObject({ total: 6, planned: 3, approved: 1, scheduled: 1, done: 1 });
  });
});

describe('tasks', () => {
  const at = '2026-12-20T09:00:00.000';
  it('follow the stage and the worker buttons', () => {
    expect(taskStateOf(stage('script', 'Not started'))).toBe('todo');
    expect(taskStateOf(stage('script', 'Writing'))).toBe('working');
    expect(taskStateOf(stage('script', 'Writing', { task: { state: 'submitted', at, by: 'u' } }))).toBe('submitted');
    expect(taskStateOf(stage('script', 'Team review'))).toBe('submitted');
    expect(taskStateOf(stage('script', 'Writing', { task: { state: 'changes', at, by: 'lead', note: 'Shorter' } }))).toBe('changes');
    expect(taskStateOf(stage('shoot', 'Planning', { task: { state: 'blocked', at, by: 'u', note: 'No camera' } }))).toBe('blocked');
    expect(taskStateOf(stage('script', 'Completed', { task: { state: 'submitted', at, by: 'u' } }))).toBe('done');
  });
  it('only the content manager, Team Lead or Admin change the status; the worker does not', () => {
    const c = { ...content([stage('script', 'Writing', { assigneeIds: ['writer'] })]), managerId: 'mgr' } as Content;
    expect(canChangeStatus(c, 'writer', 'team')).toBe(false);
    expect(canChangeStatus(c, 'mgr', 'team')).toBe(true);
    expect(canChangeStatus(c, 'x', 'lead')).toBe(true);
    expect(actionBlocker(c, c.stages[0], findAction('script', 'submit')!, 'team', 'writer')).toMatch(/content manager/);
  });
  it('done on or before the deadline is on time', () => {
    expect(onTime(stage('script', 'Completed', { actualAt: '2026-12-20T09:00' }))).toBe(true);
    expect(onTime(stage('script', 'Completed', { actualAt: '2026-12-21T09:00' }))).toBe(false);
  });
});
