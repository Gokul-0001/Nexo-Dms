import { useState } from 'react';
import { CircleAlert, CircleCheck, Hand, Lock, Play, RotateCcw, Send, Wrench } from 'lucide-react';
import type { Content, MarketingPlan, Stage } from '@/features/marketing/types';
import type { Member } from '@/shared/types/index';
import type { TaskAct } from '@/shared/api/contract';
import {
  NOT_STARTED,
  TASK_LABEL,
  TASK_TONE,
  canChangeStatus,
  lockReason,
  submitNeeds,
  taskStateOf,
  waitingOn,
} from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { fmtDT } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import { Actions, Avatar, Button, Field, Modal, Note, Textarea } from '@/shared/ui';

/**
 * The task for this stage: who is doing it and where they are. The person assigned updates it with buttons
 * (start, submit, report a problem). The content manager, Team Lead and Admin can send submitted work back;
 * they move the stage itself with the Status dropdown below.
 */
export function TaskPanel({ c, s, plan, members, edit }: { c: Content; s: Stage; plan?: MarketingPlan; members: Member[]; edit: boolean }) {
  const { user, role } = useAuth();
  const toast = useToast();
  const uid = user?.id ?? '';
  const level = role?.level ?? 'team';
  const [asking, setAsking] = useState<TaskAct | null>(null);
  const state = taskStateOf(s);
  const worker = s.assigneeIds.includes(uid);
  const boss = canChangeStatus(c, uid, level);
  const lock = s.status === NOT_STARTED ? lockReason(c, s, plan) : null;
  const needs = submitNeeds(c, s);
  const missing = needs.filter((n) => !n.ok);
  const name = (id?: string) => members.find((m) => m.id === id)?.name ?? '';
  const people = s.assigneeIds.map(name).filter(Boolean);

  if (s.status === 'Skipped') return null;

  const run = async (act: TaskAct, note?: string) => {
    try {
      await api.taskAction(c.id, s.key, act, note);
      toast(
        {
          start: 'Work started',
          submit: 'Submitted to the Team Lead',
          problem: 'Problem reported',
          solved: 'Problem marked solved',
          changes: 'Sent back for changes',
        }[act],
      );
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    }
  };

  // One line saying what is happening, from the worker's point of view.
  const line =
    state === 'todo'
      ? lock
        ? `Can't start yet: ${lock.toLowerCase()}.`
        : 'Not started yet.'
      : state === 'working'
        ? 'Being worked on.'
        : state === 'submitted'
          ? `${waitingOn(s)}${s.task?.state === 'submitted' ? ` · submitted ${fmtDT(s.task.at)}` : ''}.`
          : state === 'changes'
            ? `${name(s.task?.by) || 'The team'} asked for changes${s.task ? ` on ${fmtDT(s.task.at)}` : ''}.`
            : state === 'blocked'
              ? `${name(s.task?.by)} reported a problem${s.task ? ` on ${fmtDT(s.task.at)}` : ''}.`
              : 'Finished.';

  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/50 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex -space-x-2">{people.length ? people.map((p) => <Avatar key={p} name={p} sm />) : <Avatar name="?" sm />}</div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Task</div>
          <div className="text-sm">
            <b>{people.length ? people.join(', ') : 'No one assigned yet'}</b>
            {worker && <span className="text-primary"> (you)</span>}
            <span className="text-muted-foreground"> · {line}</span>
          </div>
        </div>
        <span className={cn('rounded-full px-3 py-1 text-xs font-semibold', TASK_TONE[state])}>{TASK_LABEL[state]}</span>
      </div>

      {/* The reason that came with the last change: changes asked, problem, or the submit note. */}
      {s.task?.note && state !== 'working' && (
        <Note tone={state === 'submitted' ? undefined : 'danger'} className="mt-3 text-sm">
          <b>{state === 'changes' ? 'Changes needed: ' : state === 'blocked' ? 'Problem: ' : 'Note: '}</b>
          {s.task.note}
        </Note>
      )}

      {/* Worker: buttons to update the task. */}
      {worker && edit && state !== 'done' && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {state === 'todo' && (
            <Button disabled={!!lock} onClick={() => run('start')}>
              <Play className="size-4" /> Start work
            </Button>
          )}
          {(state === 'working' || state === 'changes') && (
            <Button disabled={missing.length > 0} onClick={() => setAsking('submit')}>
              <Send className="size-4" /> {state === 'changes' ? 'Submit again' : 'Submit to Team Lead'}
            </Button>
          )}
          {state === 'blocked' ? (
            <Button variant="success" onClick={() => run('solved')}>
              <Wrench className="size-4" /> Problem solved
            </Button>
          ) : (
            state !== 'submitted' && (
              <Button variant="secondary" onClick={() => setAsking('problem')}>
                <Hand className="size-4" /> Report a problem
              </Button>
            )
          )}
          {state === 'submitted' && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5" /> Your work is locked until the Team Lead reviews it.
            </span>
          )}
        </div>
      )}

      {/* Worker: what to fill in before submitting. */}
      {worker && edit && (state === 'working' || state === 'changes') && needs.length > 0 && (
        <ul className="mt-3 grid gap-1 sm:grid-cols-2">
          {needs.map((n) => (
            <li key={n.label} className={cn('flex items-center gap-1.5 text-xs', n.ok ? 'text-success' : 'text-muted-foreground')}>
              {n.ok ? <CircleCheck className="size-3.5 shrink-0" /> : <CircleAlert className="size-3.5 shrink-0 text-warning" />}
              {n.label}
            </li>
          ))}
        </ul>
      )}

      {/* Content manager, Team Lead, Admin: send submitted work back, or clear a problem. */}
      {boss && edit && !worker && (state === 'submitted' || state === 'blocked') && (
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          {state === 'submitted' && s.status !== 'Client review' && s.status !== 'Scheduled' && (
            <>
              <span className="text-xs text-muted-foreground">Checked the work? Approve it with the Status dropdown below, or</span>
              <Button variant="secondary" size="sm" onClick={() => setAsking('changes')}>
                <RotateCcw className="size-4" /> Ask for changes
              </Button>
            </>
          )}
          {state === 'blocked' && (
            <Button variant="success" size="sm" onClick={() => run('solved')}>
              <Wrench className="size-4" /> Mark problem solved
            </Button>
          )}
        </div>
      )}

      {asking && (
        <AskModal
          act={asking}
          title={`${s.name} · ${c.name}`}
          onClose={() => setAsking(null)}
          onSave={async (note) => {
            if (await run(asking, note)) setAsking(null);
          }}
        />
      )}
    </div>
  );
}

function AskModal({ act, title, onClose, onSave }: { act: TaskAct; title: string; onClose: () => void; onSave: (note: string) => void }) {
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const cfg = {
    submit: { head: 'Submit to Team Lead', label: 'Note for the Team Lead (optional)', btn: 'Submit', required: false },
    problem: { head: 'Report a problem', label: 'What is stopping the work? (required)', btn: 'Report problem', required: true },
    changes: { head: 'Ask for changes', label: 'What needs to change? (required)', btn: 'Send back', required: true },
    start: { head: '', label: '', btn: '', required: false },
    solved: { head: '', label: '', btn: '', required: false },
  }[act];
  return (
    <Modal title={cfg.head} sub={title} onClose={onClose}>
      {act === 'submit' && (
        <Note className="mt-4 text-xs">The Team Lead is told. Your work is locked until they approve it or send it back.</Note>
      )}
      {act === 'changes' && <Note className="mt-4 text-xs">The person assigned sees this reason and can work on it again.</Note>}
      <Field label={cfg.label}>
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
          onClick={() => (cfg.required && !note.trim() ? setErr('Write it first.') : onSave(note.trim()))}
        >
          {cfg.btn}
        </Button>
      </Actions>
    </Modal>
  );
}
