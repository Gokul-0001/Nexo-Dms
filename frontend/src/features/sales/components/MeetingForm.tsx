import { useState } from 'react';
import { Bell, Building2, Phone, Target, UserRound, Users, Video } from 'lucide-react';
import type { Meeting, MeetingWith } from '../types';
import { CATEGORY_STYLE, DURATIONS, MEETING_CATEGORIES, REMINDERS } from '../constants';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { toISO } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useQuery } from '@/shared/hooks/useQuery';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, FormRow, Input, Modal, Note, PeoplePicker, Select, Textarea } from '@/shared/ui';

const WITH: { k: MeetingWith; label: string; icon: typeof Users }[] = [
  { k: 'outside', label: 'Outside', icon: UserRound },
  { k: 'lead', label: 'Lead', icon: Target },
  { k: 'client', label: 'Client', icon: Building2 },
  { k: 'team', label: 'Our team', icon: Users },
];

/** Next round half hour from now, as a datetime-local value. */
const nextSlot = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
  return toISO(d);
};

/** Schedule or edit a meeting or call. */
export function MeetingForm({ edit, defaults, onClose }: { edit?: Meeting; defaults?: Partial<Meeting>; onClose: () => void }) {
  const { clients, members, roles } = useAll();
  const leads = useQuery(() => api.listSalesLeads());
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState<Partial<Meeting>>(
    edit ?? {
      title: '',
      kind: 'Meeting',
      category: 'Client',
      with: 'outside',
      contactName: '',
      phone: '',
      at: nextSlot(),
      duration: 30,
      agenda: '',
      link: '',
      reminder: 30,
      attendeeIds: user ? [user.id] : [],
      ...defaults,
    },
  );
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Meeting>) => setF({ ...f, ...p });
  const people = f.attendeeIds ?? [];

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      await api.saveMeeting({ ...f, title: f.title ?? '' });
      toast(edit ? 'Meeting saved' : `${f.kind} scheduled`);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={edit ? 'Edit meeting' : 'Schedule meeting'} onClose={onClose} wide>
      <Field label="Title">
        <Input value={f.title} placeholder="e.g. Project kickoff with Acme" onChange={(e) => set({ title: e.target.value })} />
      </Field>

      <FormRow className="mt-3">
        <div>
          <div className="text-xs font-semibold text-muted-foreground">Type</div>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(['Meeting', 'Call'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => set({ kind: k })}
                className={cn(
                  'flex h-10 items-center justify-center gap-2 rounded-lg border text-sm font-semibold',
                  f.kind === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-muted',
                )}
              >
                {k === 'Meeting' ? <Video className="size-4" /> : <Phone className="size-4" />} {k}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="text-xs font-semibold text-muted-foreground">Category</div>
          <Select className="mt-1.5" value={f.category} onChange={(e) => set({ category: e.target.value as Meeting['category'] })}>
            {MEETING_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </div>
      </FormRow>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MEETING_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => set({ category: c })}
            className={cn(
              'rounded-full px-2.5 py-0.5 text-xs font-semibold',
              f.category === c ? CATEGORY_STYLE[c].chip : 'text-muted-foreground hover:bg-muted',
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-4 text-xs font-semibold text-muted-foreground">With</div>
      <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {WITH.map(({ k, label, icon: I }) => (
          <button
            key={k}
            type="button"
            onClick={() => set({ with: k })}
            className={cn(
              'flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-semibold',
              f.with === k ? 'border-primary bg-primary/12 text-primary' : 'border-border text-muted-foreground hover:bg-muted',
            )}
          >
            <I className="size-3.5" /> {label}
          </button>
        ))}
      </div>
      {f.with === 'outside' && (
        <FormRow>
          <Field label="Contact name">
            <Input value={f.contactName} placeholder="Name" onChange={(e) => set({ contactName: e.target.value })} />
          </Field>
          <Field label="Phone (optional)">
            <Input value={f.phone} placeholder="Phone" onChange={(e) => set({ phone: e.target.value })} />
          </Field>
        </FormRow>
      )}
      {f.with === 'lead' && (
        <Field label="Lead">
          <Select value={f.leadId ?? ''} onChange={(e) => set({ leadId: e.target.value })}>
            <option value="">Choose the lead…</option>
            {(leads.data ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.code} · {l.name}
                {l.company ? ` (${l.company})` : ''}
              </option>
            ))}
          </Select>
        </Field>
      )}
      {f.with === 'client' && (
        <Field label="Client">
          <Select value={f.clientId ?? ''} onChange={(e) => set({ clientId: e.target.value })}>
            <option value="">Choose the client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName} · {c.code}
              </option>
            ))}
          </Select>
        </Field>
      )}

      <FormRow>
        <Field label="Date & time">
          <Input type="datetime-local" value={f.at} onChange={(e) => set({ at: e.target.value })} />
        </Field>
        <Field label="Duration">
          <Select value={f.duration} onChange={(e) => set({ duration: Number(e.target.value) })}>
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d < 60 ? `${d} min` : `${d / 60} hour${d > 60 ? 's' : ''}`}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>

      <PeoplePicker
        label="Our people in it"
        people={members
          .filter((m) => m.active)
          .map((m) => ({ id: m.id, name: m.name, group: roles.find((r) => r.id === m.roleId)?.name ?? '' }))}
        value={people}
        onChange={(ids) => set({ attendeeIds: ids })}
      />

      <Field label="Agenda (optional)">
        <Textarea rows={2} value={f.agenda} placeholder="What will you discuss?" onChange={(e) => set({ agenda: e.target.value })} />
      </Field>
      {f.kind === 'Meeting' && (
        <Field label="Meeting link (optional)">
          <Input value={f.link} placeholder="https://meet.google.com/… or Zoom link" onChange={(e) => set({ link: e.target.value })} />
        </Field>
      )}
      <Field
        label={
          <span className="inline-flex items-center gap-1">
            <Bell className="size-3.5" /> Reminder
          </span>
        }
      >
        <Select value={f.reminder} onChange={(e) => set({ reminder: Number(e.target.value) })}>
          {REMINDERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </Field>

      {err && (
        <Note tone="danger" className="mt-3">
          {err}
        </Note>
      )}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={busy} onClick={save}>
          {edit ? 'Save' : `Schedule ${f.kind?.toLowerCase()}`}
        </Button>
      </Actions>
    </Modal>
  );
}
