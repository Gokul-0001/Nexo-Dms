import { useState } from 'react';
import { CalendarPlus, CircleCheck, Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import type { LeadStatus, Meeting, SalesLead } from '../types';
import { LEAD_STATUSES, LEAD_STATUS_TONE, MEETING_STATUS_TONE, PRIORITY_STYLE, serviceName } from '../constants';
import { followUpDue } from '../lib/sales';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { fmtDT, fmtDate, today } from '@/shared/lib/dates';
import { money } from '@/shared/lib/format';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Avatar, Button, Field, Input, Modal, Note, Segmented, Select, Textarea, useConfirm } from '@/shared/ui';
import { LeadForm } from './LeadForm';
import { MeetingForm } from './MeetingForm';

/** One lead: details, quick status change, log a call or note with the next follow-up, meetings and timeline. */
export function LeadView({ lead, meetings, onClose }: { lead: SalesLead; meetings: Meeting[]; onClose: () => void }) {
  const { members } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [asking, setAsking] = useState<LeadStatus | null>(null);
  const [kind, setKind] = useState<'call' | 'note'>('call');
  const [note, setNote] = useState('');
  const [next, setNext] = useState(lead.nextFollowUp);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? 'Someone';
  const mayEdit = can('leads', 'edit');
  const PriorityIcon = PRIORITY_STYLE[lead.priority].icon;
  const open = lead.status !== 'Converted' && lead.status !== 'Lost';
  const due = followUpDue(lead, today());
  const mine = meetings.filter((m) => m.leadId === lead.id).sort((a, b) => b.at.localeCompare(a.at));

  const update = async (u: Parameters<typeof api.updateSalesLead>[1], msg: string) => {
    try {
      await api.updateSalesLead(lead.id, u);
      toast(msg);
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };
  const changeStatus = (s: LeadStatus) => (s === 'Lost' || s === 'Converted' ? setAsking(s) : update({ status: s }, `Moved to ${s}`));

  if (editing) return <LeadForm edit={lead} onClose={() => setEditing(false)} />;
  if (scheduling)
    return (
      <MeetingForm
        defaults={{ title: `Meeting with ${lead.name}`, category: 'Sales', with: 'lead', leadId: lead.id, attendeeIds: [lead.ownerId] }}
        onClose={() => setScheduling(false)}
      />
    );

  return (
    <Modal
      title={lead.name}
      sub={`${lead.code}${lead.company ? ` · ${lead.company}` : ''}${lead.city ? ` · ${lead.city}` : ''}`}
      onClose={onClose}
      wide
    >
      {/* Status and priority */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {mayEdit ? (
          <Select
            className={cn('h-8 w-auto rounded-full border-0 py-0 pr-8 text-xs font-semibold', LEAD_STATUS_TONE[lead.status])}
            value={lead.status}
            onChange={(e) => changeStatus(e.target.value as LeadStatus)}
            aria-label="Status"
          >
            {LEAD_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        ) : (
          <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', LEAD_STATUS_TONE[lead.status])}>{lead.status}</span>
        )}
        <span
          className={cn(
            'flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-semibold',
            PRIORITY_STYLE[lead.priority].on,
          )}
        >
          <PriorityIcon className="size-3.5" />
          {lead.priority} priority
        </span>
        <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">From {lead.source}</span>
        <span className="flex-1" />
        {mayEdit && open && (
          <Button variant="success" size="sm" onClick={() => setAsking('Converted')}>
            <CircleCheck className="size-4" /> Mark converted
          </Button>
        )}
      </div>
      {lead.status === 'Converted' && (
        <Note tone="info" className="mt-3 text-sm">
          Converted on {fmtDate(lead.convertedAt)}. It stays here as a lead. Add the client yourself on the Clients page when ready.
        </Note>
      )}
      {lead.status === 'Lost' && lead.lostReason && (
        <Note className="mt-3 text-sm">
          <b>Lost:</b> {lead.lostReason}
        </Note>
      )}

      {/* Contact and numbers */}
      <div className="mt-4 grid gap-3 rounded-xl bg-muted/70 p-4 sm:grid-cols-4">
        <Info label="Phone">
          <a href={`tel:${lead.phone}`} className="flex items-center gap-1.5 text-primary">
            <Phone className="size-3.5" /> {lead.phone}
          </a>
        </Info>
        <Info label="Email">
          {lead.email ? (
            <a href={`mailto:${lead.email}`} className="flex min-w-0 items-center gap-1.5 text-primary">
              <Mail className="size-3.5 shrink-0" /> <span className="truncate">{lead.email}</span>
            </a>
          ) : (
            '—'
          )}
        </Info>
        <Info label="Budget">{lead.budget ? money(lead.budget) : '—'}</Info>
        <Info label="Owner">
          <span className="flex items-center gap-1.5">
            <Avatar name={name(lead.ownerId)} sm /> {name(lead.ownerId)}
          </span>
        </Info>
      </div>

      {lead.services.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {lead.services.map((s) => (
            <span key={s} className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              {serviceName(s)}
            </span>
          ))}
        </div>
      )}
      {lead.specialNotes && (
        <Note className="mt-3 text-sm">
          <b>Special note:</b> {lead.specialNotes}
        </Note>
      )}
      {(lead.notes || lead.meetingNotes) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {lead.notes && <TextBox label="Notes" text={lead.notes} />}
          {lead.meetingNotes && <TextBox label="Meeting notes" text={lead.meetingNotes} />}
        </div>
      )}

      {/* Follow-up: log what happened and set the next day */}
      {mayEdit && open && (
        <div className={cn('mt-4 rounded-xl border p-3.5', due ? 'border-warning/60 bg-warning/5' : 'border-border')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <b className="text-sm">Follow up</b>
            <span className={cn('text-xs', due ? 'font-semibold text-warning' : 'text-muted-foreground')}>
              {lead.nextFollowUp ? `${due ? 'Due' : 'Next'}: ${fmtDate(lead.nextFollowUp)}` : 'No follow-up set'}
            </span>
          </div>
          <div className="mt-2">
            <Segmented
              value={kind}
              onChange={setKind}
              options={[
                ['call', 'Log a call'],
                ['note', 'Add a note'],
              ]}
            />
          </div>
          <Textarea
            rows={2}
            className="mt-2"
            value={note}
            placeholder={kind === 'call' ? 'What did they say?' : 'Write a note'}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="text-xs font-semibold text-muted-foreground">
              Next follow-up
              <Input type="date" className="mt-1 w-auto" value={next} onChange={(e) => setNext(e.target.value)} />
            </label>
            <span className="flex-1" />
            <Button
              disabled={!note.trim() && next === lead.nextFollowUp}
              onClick={async () => {
                if (await update({ note, kind, nextFollowUp: next }, kind === 'call' ? 'Call logged' : 'Saved')) setNote('');
              }}
            >
              Save
            </Button>
          </div>
        </div>
      )}

      {/* Meetings */}
      <div className="mt-5 flex items-center justify-between">
        <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Meetings ({mine.length})</div>
        {can('meetings', 'create') && (
          <Button variant="secondary" size="sm" onClick={() => setScheduling(true)}>
            <CalendarPlus className="size-4" /> Schedule meeting
          </Button>
        )}
      </div>
      {mine.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No meetings yet.</p>
      ) : (
        <ul className="m-0 mt-2 grid list-none gap-1.5 p-0">
          {mine.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-lg bg-muted/70 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <b className="block truncate">{m.title}</b>
                <span className="text-xs text-muted-foreground">
                  {m.kind} · {fmtDT(m.at)} · {m.duration} min{m.outcome ? ` · ${m.outcome}` : ''}
                </span>
              </span>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', MEETING_STATUS_TONE[m.status])}>{m.status}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Timeline */}
      <div className="mt-5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Timeline</div>
      <ul className="m-0 mt-2 grid list-none gap-2.5 p-0">
        {[...lead.history].reverse().map((h, i) => (
          <li key={i} className="flex items-start gap-2.5 text-sm">
            <Avatar name={name(h.by)} sm />
            <span className="min-w-0 flex-1">
              <b>{name(h.by)}</b>
              {KIND_LABEL[h.kind] && <span className="text-muted-foreground"> · {KIND_LABEL[h.kind]}</span>}
              <span className="block">{h.text}</span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">{fmtDT(h.at)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-5 flex gap-2 border-t border-border pt-4">
        {mayEdit && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Edit lead
          </Button>
        )}
        <span className="flex-1" />
        {can('leads', 'delete') && (
          <Button
            variant="danger"
            onClick={() =>
              confirm.ask(`Delete lead ${lead.code} (${lead.name})? Its meetings stay in Meetings & Calls.`, async () => {
                await api.deleteSalesLead(lead.id);
                toast('Lead deleted');
                onClose();
              })
            }
          >
            <Trash2 className="size-4" /> Delete
          </Button>
        )}
      </div>

      {asking && (
        <StatusAsk
          status={asking}
          onClose={() => setAsking(null)}
          onSave={async (reason) => {
            if (
              await update(
                { status: asking, reason, note: asking === 'Converted' ? reason : undefined },
                asking === 'Converted' ? 'Lead converted' : 'Marked as lost',
              )
            )
              setAsking(null);
          }}
        />
      )}
      {confirm.node}
    </Modal>
  );
}

const KIND_LABEL: Partial<Record<SalesLead['history'][number]['kind'], string>> = {
  call: 'Call',
  note: 'Note',
  followup: 'Follow-up',
  meeting: 'Meeting',
};

const Info = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="mt-0.5 text-sm font-semibold">{children}</div>
  </div>
);

const TextBox = ({ label, text }: { label: string; text: string }) => (
  <div className="rounded-xl border border-border p-3">
    <div className="text-xs font-semibold text-muted-foreground">{label}</div>
    <p className="mt-1 text-sm whitespace-pre-line">{text}</p>
  </div>
);

function StatusAsk({ status, onClose, onSave }: { status: LeadStatus; onClose: () => void; onSave: (reason: string) => void }) {
  const [v, setV] = useState('');
  const won = status === 'Converted';
  return (
    <Modal title={won ? 'Mark as converted' : 'Mark as lost'} onClose={onClose}>
      {won && (
        <Note tone="info" className="mt-3 text-sm">
          The lead stays on the Leads page. No client is created. Add the client on the Clients page when you are ready.
        </Note>
      )}
      <Field label={won ? 'Note (optional), e.g. which plan they took' : 'Why was it lost? (required)'}>
        <Textarea rows={3} value={v} onChange={(e) => setV(e.target.value)} />
      </Field>
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={won ? 'success' : 'danger'} disabled={!won && !v.trim()} onClick={() => onSave(v.trim())}>
          {won ? 'Mark converted' : 'Mark lost'}
        </Button>
      </Actions>
    </Modal>
  );
}
