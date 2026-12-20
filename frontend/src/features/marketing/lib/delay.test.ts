import { describe, expect, it } from 'vitest';
import { GRACE_MS, currentStage, isDelayed, isPublishLate, isStageLate, stageDelay } from './delay';
import type { Content, Stage } from '../types';

const H = 36e5;
const NOW = new Date('2026-12-14T12:00').getTime();
const iso = (offsetHours: number) => {
  const d = new Date(NOW + offsetHours * H);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const stage = (over: Partial<Stage>): Stage => ({
  key: 'shoot',
  name: 'Shoot',
  status: 'Not started',
  assigneeIds: [],
  plannedAt: iso(0),
  notes: '',
  history: [],
  ...over,
});
const content = (stages: Stage[], publishAt = iso(48), status: Content['publish']['status'] = 'Scheduled') =>
  ({ id: 'c1', stages, publish: { scheduledAt: publishAt, reminder: '', status, changes: [] } }) as unknown as Content;

describe('stageDelay', () => {
  it('open stage: now minus deadline', () => {
    expect(stageDelay(stage({ plannedAt: iso(-5) }), NOW)).toBe(5 * H);
  });
  it('finished stage: completed minus deadline (negative = early)', () => {
    expect(stageDelay(stage({ status: 'Completed', plannedAt: iso(-10), actualAt: iso(-7) }), NOW)).toBe(3 * H);
    expect(stageDelay(stage({ status: 'Completed', plannedAt: iso(-10), actualAt: iso(-12) }), NOW)).toBe(-2 * H);
  });
  it('skipped stage never counts as delay', () => {
    expect(stageDelay(stage({ status: 'Skipped', plannedAt: iso(-100) }), NOW)).toBe(0);
  });
});

describe('isStageLate', () => {
  it('ignores delays under 30 minutes', () => {
    expect(isStageLate(stage({ plannedAt: iso(-0.25) }), NOW)).toBe(false);
    expect(GRACE_MS).toBe(30 * 60000);
  });
  it('flags delays over 30 minutes', () => {
    expect(isStageLate(stage({ plannedAt: iso(-1) }), NOW)).toBe(true);
  });
  it('a stage in a middle step is still open (Files uploaded is not Completed)', () => {
    expect(isStageLate(stage({ status: 'Files uploaded', plannedAt: iso(-9) }), NOW)).toBe(true);
  });
  it('finished and skipped stages are never late', () => {
    expect(isStageLate(stage({ status: 'Completed', plannedAt: iso(-9) }), NOW)).toBe(false);
    expect(isStageLate(stage({ status: 'Skipped', plannedAt: iso(-9) }), NOW)).toBe(false);
  });
});

describe('isPublishLate / isDelayed', () => {
  it('not posted and past schedule is late', () => {
    expect(isPublishLate(content([], iso(-2)), NOW)).toBe(true);
  });
  it('posted content is never late', () => {
    expect(isPublishLate(content([], iso(-2), 'Posted'), NOW)).toBe(false);
  });
  it('content is delayed when any stage is late', () => {
    expect(isDelayed(content([stage({ plannedAt: iso(-3) })]), NOW)).toBe(true);
    expect(isDelayed(content([stage({ plannedAt: iso(3) })]), NOW)).toBe(false);
  });
});

describe('currentStage', () => {
  it('is the first stage that is not finished', () => {
    const c = content([
      stage({ key: 'script', status: 'Completed' }),
      stage({ key: 'shoot', status: 'Completed' }),
      stage({ key: 'edit', status: 'Team review' }),
    ]);
    expect(currentStage(c).key).toBe('edit');
  });
  it('falls back to the last stage when everything is finished', () => {
    const c = content([stage({ key: 'script', status: 'Completed' }), stage({ key: 'publish', status: 'Completed' })]);
    expect(currentStage(c).key).toBe('publish');
  });
});
