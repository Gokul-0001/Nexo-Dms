import { describe, expect, it } from 'vitest';
import { blankClient, suggestShortCode, validateClient } from './clientForm';
import type { Client } from '@/shared/types';

const ok = { ...blankClient, businessName: 'Bloom Cafe', contactName: 'Ritika', shortCode: 'BLOOM', phone: '98765 43210' };
const other = { id: 'c1', shortCode: 'URBAN' } as Client;

describe('suggestShortCode', () => {
  it('uses the first word, upper-case, max 6 characters', () => {
    expect(suggestShortCode('Bloom Cafe')).toBe('BLOOM');
    expect(suggestShortCode('FitZone Gym')).toBe('FITZON');
    expect(suggestShortCode('  Dr. Rao Clinic')).toBe('DR');
  });
});

describe('validateClient', () => {
  it('accepts a complete form', () => expect(validateClient(ok, [other])).toBe(''));
  it('requires business name, client name, short code and phone', () => {
    expect(validateClient({ ...ok, businessName: ' ' }, [])).toMatch(/Business name/);
    expect(validateClient({ ...ok, contactName: '' }, [])).toMatch(/Client name/);
    expect(validateClient({ ...ok, shortCode: '' }, [])).toMatch(/Short code/);
    expect(validateClient({ ...ok, phone: '' }, [])).toMatch(/contact number/);
  });
  it('rejects a short code used by another client, but not by itself', () => {
    expect(validateClient({ ...ok, shortCode: 'urban' }, [other])).toMatch(/already used/);
    expect(validateClient({ ...ok, shortCode: 'urban' }, [other], 'c1')).toBe('');
  });
  it('checks email format only when given', () => {
    expect(validateClient({ ...ok, email: 'nope' }, [])).toMatch(/valid email/);
    expect(validateClient({ ...ok, email: '' }, [])).toBe('');
  });
  it('needs at least one service', () => expect(validateClient({ ...ok, services: [] }, [])).toMatch(/at least one service/));
});
