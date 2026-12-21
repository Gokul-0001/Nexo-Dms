import { useState } from 'react';
import { Ban, CalendarClock, CircleCheck, ExternalLink, Pencil, Phone, RotateCcw, Trash2, UserX, Video } from 'lucide-react';
import type { Meeting, MeetingStatus } from '../types';
import { CATEGORY_STYLE, MEETING_STATUS_TONE, REMINDERS } from '../constants';
import { needsUpdate, withText } from '../lib/sales';
import { api } from '@/shared/api/index';
import { cn } from '@/shared/lib/cn';
import { fmtDT, fmtTime, toISO } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Avatar, Button, Field, Modal, Note, Textarea, useConfirm } from '@/shared/ui';
import { MeetingForm } from './MeetingForm';

/** One meeting: details, join link, and Completed / Missed / Cancel with a note. */
export function MeetingView({
  m,
  leadName,
  onClose,
  now,
}: {
  m: Meeting;
  leadName: (id?: string) => string;
  onClose: () => void;
  now: number;
}) {
  const { clients, members, roles } = useAll();
  const { user, role, can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<MeetingStatus | null>(null);
  const me = user?.id ?? '';
  const boss = m.createdBy === me || role?.level !== 'team' || can('meetings', 'edit');
  const inIt = boss || m.attendeeIds.includes(me);
  const name = (id: string) => members.find((x) => x.id === id)?.name ?? 'Someone';
  const roleOf = (id: string) => roles.find((r) => r.id === members.find((x) => x.id === id)?.roleId)?.name ?? '';
  const clientName = (id?: string) => clients.find((c) => c.id === id)?.businessName ?? 'Client';
  const end = new Date(new Date(m.at).getTime() + m.duration * 60_000);
  const late = needsUpdate(m, now);

  const setStatus = async (s: MeetingStatus, note = '') => {
    try {
      await api.setMeetingStatus(m.id, s, note);
      toast(s === 'Scheduled' ? 'Back to scheduled' : `Marked ${s.toLowerCase()}`);
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };

  if (editing) return <MeetingForm edit={m} onClose={() => setEditing(false)} />;

  return (
    <Modal title={m.title} sub={`Scheduled by ${name(m.createdBy)}`} onClose={onClose} wide>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-semibold">
          {m.kind === 'Meeting' ? <Video className="size-3.5" /> : <Phone className="size-3.5" />} {m.kind}
        </span>
        <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', CATEGORY_STYLE[m.category].chip)}>{m.category}</span>
        <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', MEETING_STATUS_TONE[m.status])}>{m.status}</span>
        {m.reminder > 0 && m.status === 'Scheduled' && (
          <span className="text-xs text-muted-foreground">Reminder {REMINDERS.find(([v]) => v === m.reminder)?.[1].toLowerCase()}</span>
        )}
      </div>

      {late && inIt && (
        <Note className="mt-3 text-sm">This {m.kind.toLowerCase()} time is over. Mark it Completed, Missed or Cancelled.</Note>
      )}

      <div className="mt-4 grid gap-3 rounded-xl bg-muted/70 p-4 sm:grid-cols-3">
        <div>
          <div className="text-xs text-muted-foreground">When</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
            <CalendarClock className="size-4" /> {fmtDT(m.at)}
          </div>
          <div className="text-xs text-muted-foreground">
            till {fmtTime(toISO(end))} · {m.duration} min
          </div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">With</div>
          <div className="mt-0.5 text-sm font-semibold">{withText(m, leadName, clientName)}</div>
          {m.phone && (
            <a href={`tel:${m.phone}`} className="text-xs text-primary">
              {m.phone}
            </a>
          )}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Our people</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {m.attendeeIds.map((id) => (
              <span
                key={id}
                className="flex items-center gap-1.5 rounded-full bg-card py-0.5 pr-2.5 pl-0.5 text-xs font-medium"
                title={roleOf(id)}
              >
                <Avatar name={name(id)} sm /> {name(id)}
              </span>
            ))}
          </div>
        </div>
      </div>

      {m.agenda && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-muted-foreground">Agenda</div>
          <p className="mt-1 text-sm whitespace-pre-line">{m.agenda}</p>
        </div>
      )}
      {m.outcome && (
        <Note tone={m.status === 'Completed' ? 'info' : 'danger'} className="mt-4 text-sm">
          <b>{m.status === 'Completed' ? 'Outcome: ' : 'Reason: '}</b>
          {m.outcome}
        </Note>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        {m.link && m.status === 'Scheduled' && (
          <a href={m.link} target="_blank" rel="noreferrer">
            <Button>
              <ExternalLink className="size-4" /> Join meeting
            </Button>
          </a>
        )}
        {inIt && m.status === 'Scheduled' && (
          <>
            <Button variant="success" onClick={() => setAsking('Completed')}>
              <CircleCheck className="size-4" /> Completed
            </Button>
            <Button variant="secondary" onClick={() => setAsking('Missed')}>
              <UserX className="size-4" /> Missed
            </Button>
            <Button variant="secondary" onClick={() => setAsking('Cancelled')}>
              <Ban className="size-4" /> Cancel
            </Button>
          </>
        )}
        {inIt && m.status !== 'Scheduled' && (
          <Button variant="secondary" onClick={() => setStatus('Scheduled')}>
            <RotateCcw className="size-4" /> Back to scheduled
          </Button>
        )}
        <span className="flex-1" />
        {boss && m.status === 'Scheduled' && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Edit / reschedule
          </Button>
        )}
        {(m.createdBy === me || can('meetings', 'delete')) && (
          <Button
            variant="danger"
            size="icon"
            aria-label="Delete meeting"
            onClick={() =>
              confirm.ask(`Delete "${m.title}"?`, async () => {
                await api.deleteMeeting(m.id);
                toast('Meeting deleted');
                onClose();
              })
            }
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>

      {asking && (
        <OutcomeAsk
          status={asking}
          kind={m.kind}
          onClose={() => setAsking(null)}
          onSave={async (note) => {
            if (await setStatus(asking, note)) setAsking(null);
          }}
        />
      )}
      {confirm.node}
    </Modal>
  );
}

function OutcomeAsk({
  status,
  kind,
  onClose,
  onSave,
}: {
  status: MeetingStatus;
  kind: string;
  onClose: () => void;
  onSave: (note: string) => void;
}) {
  const [v, setV] = useState('');
  const need = status === 'Cancelled';
  const label =
    status === 'Completed'
      ? 'What was decided? (optional)'
      : status === 'Missed'
        ? 'What happened? (optional)'
        : 'Why is it cancelled? (required)';
  return (
    <Modal title={`Mark ${kind.toLowerCase()} ${status.toLowerCase()}`} onClose={onClose}>
      <Field label={label}>
        <Textarea rows={3} value={v} onChange={(e) => setV(e.target.value)} />
      </Field>
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Back
        </Button>
        <Button variant={status === 'Completed' ? 'success' : 'danger'} disabled={need && !v.trim()} onClick={() => onSave(v.trim())}>
          Mark {status.toLowerCase()}
        </Button>
      </Actions>
    </Modal>
  );
}
