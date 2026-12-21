import { useState } from 'react';
import { Check } from 'lucide-react';
import type { SalesLead } from '../types';
import { LEAD_PRIORITIES, LEAD_SERVICES, LEAD_SOURCES, LEAD_STATUSES, LEAD_STATUS_DOT, PRIORITY_STYLE } from '../constants';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Button, Field, FormRow, FormSection, Input, Modal, Note, Select, Textarea } from '@/shared/ui';

const blank = (me: string): Partial<SalesLead> => ({
  name: '',
  company: '',
  email: '',
  phone: '',
  city: '',
  status: 'New',
  source: 'WhatsApp',
  priority: 'Medium',
  services: [],
  budget: 0,
  ownerId: me,
  nextFollowUp: '',
  notes: '',
  meetingNotes: '',
  specialNotes: '',
});

/** Add or edit a lead. On a new lead, a meeting time creates a meeting linked to it. */
export function LeadForm({ edit, onClose, onSaved }: { edit?: SalesLead; onClose: () => void; onSaved?: (l: SalesLead) => void }) {
  const { members, roles } = useAll();
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState<Partial<SalesLead>>(edit ?? blank(user?.id ?? ''));
  const [meetAt, setMeetAt] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<SalesLead>) => setF({ ...f, ...p });
  const services = f.services ?? [];
  // Owners: anyone whose role can work on leads.
  const owners = members.filter((m) => {
    const r = roles.find((x) => x.id === m.roleId);
    return m.active && (r?.level !== 'team' || r?.permissions.leads?.edit);
  });

  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      const l = await api.saveSalesLead({ ...f, name: f.name ?? '' });
      if (meetAt && !edit)
        await api.saveMeeting({
          title: `Meeting with ${l.name}${l.company ? ` (${l.company})` : ''}`,
          kind: 'Meeting',
          category: 'Sales',
          with: 'lead',
          leadId: l.id,
          at: meetAt,
          duration: 30,
          reminder: 30,
          agenda: f.meetingNotes ?? '',
          attendeeIds: [l.ownerId],
        });
      toast(edit ? 'Lead saved' : meetAt ? 'Lead added and meeting scheduled' : 'Lead added');
      onSaved?.(l);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={edit ? `Edit lead · ${edit.code}` : 'Add lead'} sub="Pick every service they are interested in." onClose={onClose} wide>
      <FormSection title="Contact info" />
      <FormRow>
        <Field label="Name">
          <Input value={f.name} placeholder="e.g. Rahul Mehta" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="Company (optional)">
          <Input value={f.company} placeholder="e.g. Spice Route Restaurant" onChange={(e) => set({ company: e.target.value })} />
        </Field>
      </FormRow>
      <FormRow>
        <Field label="Phone">
          <Input value={f.phone} inputMode="tel" placeholder="98765 43210" onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label="Email (optional)">
          <Input value={f.email} type="email" placeholder="name@company.com" onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="City (optional)">
          <Input value={f.city} placeholder="e.g. Pune" onChange={(e) => set({ city: e.target.value })} />
        </Field>
      </FormRow>

      <FormSection title="Lead info" />
      <FormRow>
        <Field label="Status">
          <Select value={f.status} onChange={(e) => set({ status: e.target.value as SalesLead['status'] })}>
            {LEAD_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Source">
          <Select value={f.source} onChange={(e) => set({ source: e.target.value })}>
            {LEAD_SOURCES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <Field label="Owner">
          <Select value={f.ownerId} onChange={(e) => set({ ownerId: e.target.value })}>
            {owners.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
      </FormRow>
      {f.status === 'Lost' && (
        <Field label="Why was it lost?">
          <Input value={f.lostReason ?? ''} placeholder="e.g. Budget too low" onChange={(e) => set({ lostReason: e.target.value })} />
        </Field>
      )}
      {f.status && f.status !== (edit?.status ?? 'New') && (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className={cn('size-2 rounded-full', LEAD_STATUS_DOT[f.status])} />
          {f.status === 'Converted'
            ? 'Converted leads stay on this page. Add the client yourself on the Clients page.'
            : `Status will be ${f.status}.`}
        </p>
      )}

      <div className="mt-3 text-xs font-semibold text-muted-foreground">Priority</div>
      <div className="mt-1.5 grid grid-cols-3 gap-2">
        {LEAD_PRIORITIES.map((p) => {
          const P = PRIORITY_STYLE[p];
          const on = f.priority === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => set({ priority: p })}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition',
                on ? P.on : 'border-border hover:bg-muted',
              )}
            >
              <P.icon className={cn('size-5 shrink-0', on ? '' : 'text-muted-foreground')} />
              <span className="min-w-0">
                <span className={cn('block text-sm font-semibold', !on && 'text-foreground')}>{p}</span>
                <span className="block truncate text-[11px] font-normal text-muted-foreground">{P.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between text-xs font-semibold text-muted-foreground">
        Services interested in
        <span className="font-normal">{services.length ? `${services.length} chosen` : 'Choose one or more'}</span>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {LEAD_SERVICES.map((s) => {
          const on = services.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => set({ services: on ? services.filter((x) => x !== s.key) : [...services, s.key] })}
              className={cn(
                'relative flex items-center gap-2.5 rounded-xl border p-2 text-left text-[13px] transition',
                on ? 'border-primary bg-primary/8 font-semibold' : 'border-border hover:bg-muted',
              )}
            >
              <span
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-lg',
                  on ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                )}
              >
                <s.icon className="size-4" strokeWidth={1.9} />
              </span>
              <span className="min-w-0 leading-tight">{s.label}</span>
              {on && <Check className="absolute top-1.5 right-1.5 size-3.5 text-primary" strokeWidth={3} />}
            </button>
          );
        })}
      </div>

      <Field label="Budget (₹, optional)">
        <Input
          type="number"
          min={0}
          value={f.budget || ''}
          placeholder="Enter budget amount"
          onChange={(e) => set({ budget: Number(e.target.value) })}
        />
      </Field>

      <FormSection title="Follow up" />
      <FormRow>
        <Field label="Next follow-up date (you get a reminder that day)">
          <Input type="date" value={f.nextFollowUp} onChange={(e) => set({ nextFollowUp: e.target.value })} />
        </Field>
        {!edit && (
          <Field label="Meeting date & time (optional, adds it to Meetings)">
            <Input type="datetime-local" value={meetAt} onChange={(e) => setMeetAt(e.target.value)} />
          </Field>
        )}
      </FormRow>
      <Field label="Notes">
        <Textarea
          rows={3}
          value={f.notes}
          placeholder="What do they need? What did you talk about?"
          onChange={(e) => set({ notes: e.target.value })}
        />
      </Field>
      <Field label="Meeting notes (optional)">
        <Textarea rows={2} value={f.meetingNotes} onChange={(e) => set({ meetingNotes: e.target.value })} />
      </Field>
      <Field label="Special notes (optional)">
        <Textarea
          rows={2}
          className="border-warning/60 focus:border-warning"
          value={f.specialNotes}
          placeholder="Anything the team must not miss"
          onChange={(e) => set({ specialNotes: e.target.value })}
        />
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
          {edit ? 'Save lead' : 'Add lead'}
        </Button>
      </Actions>
    </Modal>
  );
}
