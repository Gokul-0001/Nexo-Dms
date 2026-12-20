import type { Client } from '@/shared/types';

/** The fields a user edits in the client form. */
export type ClientDraft = Pick<
  Client,
  | 'businessName'
  | 'shortCode'
  | 'contactName'
  | 'phone'
  | 'email'
  | 'teamContactName'
  | 'teamContactPhone'
  | 'services'
  | 'socials'
  | 'active'
  | 'address'
  | 'gst'
  | 'notes'
>;

export const blankClient: ClientDraft = {
  businessName: '',
  shortCode: '',
  contactName: '',
  phone: '',
  email: '',
  teamContactName: '',
  teamContactPhone: '',
  services: ['marketing'],
  socials: [],
  active: true,
  address: '',
  gst: '',
  notes: '',
};

export const toDraft = (c: Client): ClientDraft => ({
  businessName: c.businessName,
  shortCode: c.shortCode,
  contactName: c.contactName,
  phone: c.phone,
  email: c.email,
  teamContactName: c.teamContactName ?? '',
  teamContactPhone: c.teamContactPhone ?? '',
  services: c.services,
  socials: c.socials ?? [],
  active: c.active,
  address: c.address,
  gst: c.gst,
  notes: c.notes,
});

/** Suggest a short code from the business name: first word, letters/numbers only, max 6 characters. */
export const suggestShortCode = (name: string) =>
  (name.trim().split(/\s+/)[0] ?? '')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 6)
    .toUpperCase();

/** Returns an error message, or '' when the draft is valid. `selfId` = the client being edited. */
export function validateClient(v: ClientDraft, others: Client[], selfId?: string): string {
  if (!v.businessName.trim()) return 'Business name is required';
  if (!v.contactName.trim()) return 'Client name is required';
  if (!v.shortCode.trim()) return 'Short code is required';
  if (others.some((c) => c.id !== selfId && c.shortCode.toUpperCase() === v.shortCode.trim().toUpperCase()))
    return `Short code "${v.shortCode.trim().toUpperCase()}" is already used by another client`;
  if (!v.phone.trim()) return 'Client contact number is required';
  if (v.email.trim() && !/^\S+@\S+\.\S+$/.test(v.email.trim())) return 'Enter a valid email address';
  if (v.services.length === 0) return 'Choose at least one service';
  if (v.services.includes('marketing') && (v.socials ?? []).some((s) => !s.handle.trim()))
    return 'Enter the username / handle for every social media account, or remove the empty row';
  return '';
}
