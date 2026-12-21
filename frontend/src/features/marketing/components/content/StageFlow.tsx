import { useState } from 'react';
import { ArrowRight, Check, CircleAlert, CircleCheck, Clock, Lock, RefreshCw, RotateCcw, ShieldCheck, UserCheck } from 'lucide-react';
import type { Content, MarketingPlan, Stage } from '@/features/marketing/types';
import type { Member } from '@/shared/types/index';
import {
  DONE,
  NOT_STARTED,
  STAGE_FLOW,
  STEP_HINT,
  type StageAction,
  actionBlocker,
  actionsFor,
  canChangeStatus,
  whoCan,
  lockReason,
  needsFor,
  roundsOf,
  stepOf,
} from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { cn } from '@/shared/lib/cn';
import { Actions, Avatar, Badge, Button, Field, Modal, Note, Select, Tag, Textarea } from '@/shared/ui';

/** The steps of a stage as a progress bar: done steps ticked, the current one highlighted. */
export function StepBar({ s }: { s: Stage }) {
  const flow = STAGE_FLOW[s.key];
  const cur = flow.indexOf(s.status);
  const r = roundsOf(s);
  const rounds = [
    r.team && `${r.team} team change${r.team > 1 ? 's' : ''}`,
    r.client && `${r.client} client change${r.client > 1 ? 's' : ''}`,
    r.reschedule && `${r.reschedule} reschedule${r.reschedule > 1 ? 's' : ''}`,
    r.fix && `${r.fix} footage fix${r.fix > 1 ? 'es' : ''}`,
  ].filter(Boolean);
  if (s.status === 'Skipped')
    return <p className="mt-3 text-xs text-muted-foreground">Skipped: this is a General Post, so no shoot is needed.</p>;
  return (
    <div className="mt-4">
      <ol className="flex items-start">
        {flow.map((step, i) => {
          const done = i < cur || s.status === DONE;
          const now = i === cur && s.status !== DONE;
          return (
            <li key={step} className="relative flex min-w-0 flex-1 flex-col items-center text-center">
              {i > 0 && (
                <span className={cn('absolute top-3 right-1/2 h-0.5 w-full -translate-y-1/2', i <= cur ? 'bg-success' : 'bg-border')} />
              )}
              <span
                className={cn(
                  'relative z-10 grid size-6 place-items-center rounded-full border-2 text-[11px] font-bold',
                  done
                    ? 'border-success bg-success text-white'
                    : now
                      ? 'border-primary bg-primary text-white ring-4 ring-primary/20'
                      : 'border-border bg-card text-muted-foreground',
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span
                className={cn(
                  'mt-1.5 px-0.5 text-[11px] leading-tight',
                  now ? 'font-semibold text-primary' : done ? 'text-foreground' : 'text-muted-foreground',
                )}
              >
                {step}
              </span>
            </li>
          );
        })}
      </ol>
      {rounds.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {rounds.map((x) => (
            <Badge key={x as string} tone="warning">
              <RotateCcw className="mr-1 inline size-3" />
              {x}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

/** "Next step" card: what this step means, the buttons for what can happen next, and what each one still needs. */
export function NextStep({
  c,
  s,
  plan,
  edit,
  members = [],
}: {
  c: Content;
  s: Stage;
  plan?: MarketingPlan;
  edit: boolean;
  members?: Member[];
}) {
  const { role, user } = useAuth();
  const level = role?.level ?? 'team';
  const uid = user?.id ?? '';
  const mayUpdate = canChangeStatus(c, uid, level);
  // Who changes the status: the content manager chosen for this content (plus Team Lead and Admin).
  const people = [c.managerId]
    .filter(Boolean)
    .map((id) => ({ id, name: members.find((m) => m.id === id)?.name ?? '', tag: 'Content manager' }))
    .filter((p) => p.name);
  const [pressing, setPressing] = useState<StageAction | null>(null);
  const actions = actionsFor(s, level);
  const leadOnly = actions.length > 0 && actions.every((a) => a.lead);
  const lock = s.status === NOT_STARTED ? lockReason(c, s, plan) : null;
  const forward = actions.filter((a) => !a.back);
  const { no, total } = stepOf(s);

  if (s.status === 'Skipped') return null;
  return (
    <div className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold tracking-wider text-primary uppercase">
          {s.status === DONE ? 'Finished' : `Step ${no} of ${total} · ${s.status}`}
        </div>
        {!edit && <span className="text-xs text-muted-foreground">View only</span>}
      </div>
      <p className="mt-1 text-sm">{STEP_HINT[s.status] ?? ''}</p>

      {/* Status: choose the next step; every change asks to confirm. */}
      <div className="mt-3 grid gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-[280px_1fr]">
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <RefreshCw className="size-3.5" />
            Change status
          </div>
          {mayUpdate ? (
            <Select
              value=""
              disabled={!edit || actions.length === 0}
              onChange={(e) => {
                const a = actions.find((x) => x.id === e.target.value);
                if (a) setPressing(a);
              }}
            >
              <option value="">{s.status} (current)</option>
              {actions.map((a) => {
                const blocked = !!actionBlocker(c, s, a, level, uid) || (!!lock && level !== 'admin');
                return (
                  <option key={a.id} value={a.id} disabled={blocked}>
                    {a.back ? '↩ ' : '→ '}
                    {a.to} · {a.label}
                    {blocked ? ' (not yet)' : ''}
                  </option>
                );
              })}
            </Select>
          ) : (
            <div className="flex h-10 items-center gap-2 rounded-lg border border-border bg-muted px-3 text-sm">
              <Lock className="size-3.5 text-muted-foreground" /> {s.status}
            </div>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            {!mayUpdate
              ? s.assigneeIds.includes(uid)
                ? 'You update your task with the buttons above. The status is changed by the people on the right.'
                : 'Only the people on the right can change the status.'
              : actions.length === 0
                ? 'No more steps for this stage.'
                : 'Pick the next step. You will be asked to confirm.'}
          </p>
        </div>
        <div className="md:border-l md:border-border md:pl-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <UserCheck className="size-3.5" />
            Who can change the status
          </div>
          <div className="flex flex-wrap gap-2">
            {!leadOnly &&
              people.map((p) => (
                <span
                  key={p.id}
                  className={cn(
                    'flex items-center gap-2 rounded-full border border-border bg-muted py-1 pr-3 pl-1 text-xs',
                    p.id === uid && 'border-primary/50 bg-primary/10',
                  )}
                >
                  <Avatar name={p.name} sm />
                  <span>
                    <b className="text-foreground">{p.name}</b>
                    {p.id === uid && <span className="text-primary"> (you)</span>}
                    <span className="block text-[11px] leading-tight text-muted-foreground">{p.tag}</span>
                  </span>
                </span>
              ))}
            <span className="flex items-center gap-2 rounded-full border border-border bg-muted py-1 pr-3 pl-1 text-xs">
              <span className="grid size-7 place-items-center rounded-full bg-warning/15 text-warning">
                <ShieldCheck className="size-4" />
              </span>
              <span>
                <b className="text-foreground">Team Lead & Admin</b>
                <span className="block text-[11px] leading-tight text-muted-foreground">
                  {leadOnly ? 'Approval needed' : 'Can always update'}
                </span>
              </span>
            </span>
          </div>
          {leadOnly && actions.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">This step is an approval, so only the Team Lead or Admin can move it.</p>
          )}
        </div>
      </div>

      {lock && (
        <Note tone={level === 'admin' ? 'warning' : 'danger'} className="mt-3 flex items-center gap-2 text-xs">
          <Lock className="size-3.5 shrink-0" />
          Locked: {lock}.{level === 'admin' ? ' As Admin you can still start it with a reason.' : ''}
        </Note>
      )}

      {/* What must be filled in before the next step can be chosen in the Status dropdown. */}
      {edit &&
        mayUpdate &&
        forward
          .filter((a) => needsFor(c, s, a).length > 0)
          .map((a) => (
            <div key={a.id} className="mt-3 rounded-lg border border-border bg-card p-3">
              <div className="text-xs text-muted-foreground">
                Before changing the status to <b className="text-foreground">{a.to}</b>, fill in:
              </div>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {needsFor(c, s, a).map((n) => (
                  <li key={n.label} className={cn('flex items-center gap-1.5 text-xs', n.ok ? 'text-success' : 'text-muted-foreground')}>
                    {n.ok ? <CircleCheck className="size-3.5 shrink-0" /> : <CircleAlert className="size-3.5 shrink-0 text-warning" />}
                    {n.label}
                  </li>
                ))}
              </ul>
            </div>
          ))}
      {pressing && <StageActionModal c={c} s={s} plan={plan} a={pressing} onClose={() => setPressing(null)} />}
    </div>
  );
}

/** Confirms one button press: from → to, the reason (needed for send-backs and locked stages), and records who and when. */
function StageActionModal({ c, s, plan, a, onClose }: { c: Content; s: Stage; plan?: MarketingPlan; a: StageAction; onClose: () => void }) {
  const toast = useToast();
  const { role, user } = useAuth();
  const level = role?.level ?? 'team';
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const lock = a.from === NOT_STARTED ? lockReason(c, s, plan) : null;
  const override = !!lock && level === 'admin';
  const needsReason = !!a.back || override;
  const label =
    a.back === 'team'
      ? 'What does the team want changed?'
      : a.back === 'client'
        ? 'What did the client ask to change?'
        : a.back === 'reschedule'
          ? 'Why is it not ready / being moved?'
          : a.back === 'fix'
            ? 'What is wrong with the footage?'
            : a.back === 'reopen'
              ? 'Why reopen it?'
              : override
                ? 'Why start it while it is locked?'
                : 'Note (optional)';

  const save = async () => {
    if (needsReason && !reason.trim()) return setErr('Write the reason first.');
    setBusy(true);
    try {
      await api.stageAction(c.id, s.key, a.id, { reason: reason.trim(), override });
      toast(`${s.name}: ${a.label}`);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Confirm status change" sub={`${s.name} · ${c.code} ${c.name}`} onClose={onClose}>
      <p className="mt-4 text-sm">
        Change the <b>{s.name}</b> status from <b>{s.status}</b> to <b>{a.to}</b>
        {a.back ? ' (sent back)' : ''}?
      </p>
      <div className="mt-3 flex items-center justify-center gap-3 rounded-xl border border-border bg-muted py-4">
        <Tag s={s.status} />
        <ArrowRight className="size-4 text-muted-foreground" />
        <Tag s={a.to} />
      </div>
      <p className="mt-2 text-center text-xs text-muted-foreground">Action: {a.label}</p>
      {override && (
        <Note tone="warning" className="mt-3 text-xs">
          This stage is locked ({lock}). As Admin you can start it anyway; the reason is kept in the activity.
        </Note>
      )}
      {a.to === DONE && <Note className="mt-3 text-xs">{a.hint ?? 'This completes the stage.'} The next stage unlocks.</Note>}
      <Field label={needsReason ? `${label} (required)` : label}>
        <Textarea rows={3} value={reason} autoFocus onChange={(e) => setReason(e.target.value)} />
      </Field>
      <div className="mt-3 grid gap-1.5 rounded-lg border border-border px-3 py-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <UserCheck className="size-3.5 shrink-0" />
          <span>
            Updated by <b className="text-foreground">{user?.name}</b>
          </span>
        </div>
        <div className="pl-5.5">Allowed to update: {whoCan(a)}</div>
        <div className="flex items-center gap-2">
          <Clock className="size-3.5 shrink-0" />
          The date & time is recorded automatically and shown in Activity.
        </div>
      </div>
      {err && (
        <Note tone="danger" className="mt-3 text-xs">
          {err}
        </Note>
      )}
      <Actions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button disabled={busy} variant={a.back ? 'danger' : 'primary'} onClick={save}>
          Yes, change to {a.to}
        </Button>
      </Actions>
    </Modal>
  );
}
