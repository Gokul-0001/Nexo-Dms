import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CalendarClock, CircleCheck, Globe, Hand, Pencil, Play, RotateCcw, Send, ThumbsUp, Trash2, Wrench } from 'lucide-react';
import type { WorkTask } from '@/features/marketing/types';
import type { WorkAct } from '@/shared/api/contract';
import { TASK_LABEL, TASK_TONE } from '@/features/marketing/lib/content';
import { PRIORITY_TONE, canCheckWork, workLate, workOnTime } from '@/features/marketing/lib/workTasks';
import { api } from '@/shared/api/index';
import { durationText, fmtDT } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Avatar, Button, Field, Modal, Note, Textarea, useConfirm } from '@/shared/ui';
import { WorkTaskForm } from './WorkTaskForm';

/** One piece of other work: details, people, and the buttons for whoever is looking at it. */
export function WorkTaskView({ t, onClose }: { t: WorkTask; onClose: () => void }) {
  const { clients, members } = useAll();
  const { user, role, can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [asking, setAsking] = useState<WorkAct | null>(null);
  const [editing, setEditing] = useState(false);
  const [now] = useState(() => Date.now());
  const uid = user?.id ?? '';
  const worker = t.assigneeIds.includes(uid);
  const boss = canCheckWork(t, uid, role?.level ?? 'team', can('tasks', 'edit'));
  const mayDelete = can('tasks', 'delete') || (t.createdBy === uid && t.state === 'todo');
  const client = clients.find((c) => c.id === t.clientId);
  const name = (id: string) => members.find((m) => m.id === id)?.name ?? 'Someone';
  const late = workLate(t, now);

  const run = async (act: WorkAct, note?: string) => {
    try {
      const r = await api.workTaskAction(t.id, act, note);
      toast(r.history.at(-1)?.action ?? 'Saved');
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };

  if (editing) return <WorkTaskForm edit={t} onClose={() => setEditing(false)} />;

  return (
    <Modal title={t.title} sub={`Created by ${name(t.createdBy)} · ${fmtDT(t.createdAt)}`} onClose={onClose} wide>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', TASK_TONE[t.state])}>{TASK_LABEL[t.state]}</span>
        <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', PRIORITY_TONE[t.priority])}>{t.priority} priority</span>
        {t.check && <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">Checked before done</span>}
        {t.state === 'done' && (
          <span
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold',
              workOnTime(t) ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger',
            )}
          >
            {workOnTime(t) ? 'On time' : 'Late'}
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-3 rounded-xl bg-muted/70 p-4 sm:grid-cols-3">
        <div>
          <div className="text-xs text-muted-foreground">For</div>
          {client ? (
            <Link to={`/clients/${client.id}`} className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-primary">
              <Building2 className="size-4" /> {client.businessName}
            </Link>
          ) : (
            <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
              <Globe className="size-4 text-muted-foreground" /> General work
            </div>
          )}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Deadline</div>
          <div className={cn('mt-0.5 flex items-center gap-1.5 text-sm font-semibold', late && 'text-danger')}>
            <CalendarClock className="size-4" /> {fmtDT(t.dueAt)}
          </div>
          {late && <div className="text-xs text-danger">{durationText(now - new Date(t.dueAt).getTime())} late</div>}
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Who</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {t.assigneeIds.map((id) => (
              <span key={id} className="flex items-center gap-1.5 rounded-full bg-card py-0.5 pr-2.5 pl-0.5 text-xs font-medium">
                <Avatar name={name(id)} sm /> {name(id)}
                {id === uid && <span className="text-primary">(you)</span>}
              </span>
            ))}
          </div>
        </div>
      </div>

      {t.details && <p className="mt-4 text-sm whitespace-pre-line">{t.details}</p>}

      {t.note && t.state !== 'working' && t.state !== 'done' && (
        <Note tone={t.state === 'submitted' ? undefined : 'danger'} className="mt-4 text-sm">
          <b>{t.state === 'changes' ? 'Changes needed: ' : t.state === 'blocked' ? 'Problem: ' : 'Note: '}</b>
          {t.note}
        </Note>
      )}

      {/* Buttons: the person doing it, then whoever checks it. */}
      <div className="mt-4 flex flex-wrap gap-2">
        {worker && t.state === 'todo' && (
          <Button onClick={() => run('start')}>
            <Play className="size-4" /> Start work
          </Button>
        )}
        {worker && (t.state === 'working' || t.state === 'changes') && (
          <Button onClick={() => (t.check ? setAsking('submit') : run('submit'))}>
            {t.check ? <Send className="size-4" /> : <CircleCheck className="size-4" />}
            {t.check ? (t.state === 'changes' ? 'Submit again' : 'Submit for checking') : 'Mark done'}
          </Button>
        )}
        {worker && t.state !== 'done' && t.state !== 'blocked' && t.state !== 'submitted' && (
          <Button variant="secondary" onClick={() => setAsking('problem')}>
            <Hand className="size-4" /> Report a problem
          </Button>
        )}
        {(worker || boss) && t.state === 'blocked' && (
          <Button variant="success" onClick={() => run('solved')}>
            <Wrench className="size-4" /> Problem solved
          </Button>
        )}
        {boss && t.state === 'submitted' && (
          <>
            <Button variant="success" onClick={() => run('approve')}>
              <ThumbsUp className="size-4" /> Approve · done
            </Button>
            <Button variant="secondary" onClick={() => setAsking('changes')}>
              <RotateCcw className="size-4" /> Ask for changes
            </Button>
          </>
        )}
        {boss && t.state === 'done' && (
          <Button variant="secondary" onClick={() => setAsking('reopen')}>
            <RotateCcw className="size-4" /> Reopen
          </Button>
        )}
        <span className="flex-1" />
        {boss && t.state !== 'done' && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Pencil className="size-4" /> Edit
          </Button>
        )}
        {mayDelete && (
          <Button
            variant="danger"
            size="icon"
            aria-label="Delete task"
            onClick={() =>
              confirm.ask(`Delete "${t.title}"?`, async () => {
                await api.deleteWorkTask(t.id);
                toast('Task deleted');
                onClose();
              })
            }
          >
            <Trash2 className="size-4" />
          </Button>
        )}
      </div>
      {worker && t.state === 'submitted' && (
        <p className="mt-2 text-xs text-muted-foreground">Submitted. Waiting for {name(t.createdBy)} to check it.</p>
      )}

      {/* What happened, newest first. */}
      <div className="mt-5">
        <div className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Activity</div>
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {[...t.history].reverse().map((h, i) => (
            <li key={i} className="flex items-start gap-2.5 text-sm">
              <Avatar name={name(h.by)} sm />
              <span className="min-w-0 flex-1">
                <b>{name(h.by)}</b> · {h.action}
                {h.note && <span className="mt-0.5 block rounded-md bg-muted px-2 py-1 text-xs">{h.note}</span>}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{fmtDT(h.at)}</span>
            </li>
          ))}
        </ul>
      </div>

      {asking && (
        <ReasonModal
          act={asking}
          onClose={() => setAsking(null)}
          onSave={async (note) => {
            if (await run(asking, note)) setAsking(null);
          }}
        />
      )}
      {confirm.node}
    </Modal>
  );
}

function ReasonModal({ act, onClose, onSave }: { act: WorkAct; onClose: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const cfg: Partial<Record<WorkAct, { head: string; label: string; btn: string; required: boolean }>> = {
    submit: { head: 'Submit for checking', label: 'Note (optional)', btn: 'Submit', required: false },
    problem: { head: 'Report a problem', label: 'What is stopping the work? (required)', btn: 'Report problem', required: true },
    changes: { head: 'Ask for changes', label: 'What needs to change? (required)', btn: 'Send back', required: true },
    reopen: { head: 'Reopen task', label: 'Why reopen it? (required)', btn: 'Reopen', required: true },
  };
  const c = cfg[act]!;
  return (
    <Modal title={c.head} onClose={onClose}>
      <Field label={c.label}>
        <Textarea rows={3} value={note} autoFocus onChange={(e) => setNote(e.target.value)} />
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
        <Button
          variant={act === 'submit' ? 'primary' : 'danger'}
          onClick={() => (c.required && !note.trim() ? setErr('Write it first.') : onSave(note.trim()))}
        >
          {c.btn}
        </Button>
      </Actions>
    </Modal>
  );
}
