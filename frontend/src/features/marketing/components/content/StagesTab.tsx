import { useState } from 'react';
import { CalendarClock, Check, CheckCircle2, Lock, Pause, UserCheck } from 'lucide-react';
import { Content, MarketingPlan, Stage } from '@/features/marketing/types';
import { GRACE_MS, stageDelay } from '@/features/marketing/lib/delay';
import type { Client, Member, Role } from '@/shared/types/index';
import { StageAssignModal } from './StageAssignModal';
import { StageStatusModal } from './StageStatusModal';
import { StageActivity } from './StageActivity';
import { StageWork } from './StageWork';
import { STAGE_FLOW, STAGE_OWNER, contentTeamIds, isDone, isStarted, lockReason } from '@/features/marketing/lib/content';
import { api } from '@/shared/api/index';
import { durationText, fmtDT, fmtDate, fmtTime } from '@/shared/lib/dates';
import { useToast } from '@/shared/hooks/toast';
import { useAuth } from '@/shared/hooks/auth';
import { Actions, Avatar, Badge, Button, Field, Input, Modal, Note, Select, Tag } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';

type Props = {
  c: Content;
  plan?: MarketingPlan;
  client?: Client;
  members: Member[];
  roles: Role[];
  all: Content[];
  edit: boolean;
  onOpenTeam: () => void;
  onOpenPublishing: () => void;
};

/** Production workflow: a row of stage cards to scan progress, and one stage opened below to work on. */
export function StagesTab({ c, plan, client, members, roles, all, edit, onOpenTeam, onOpenPublishing }: Props) {
  const { role } = useAuth();
  const [assigning, setAssigning] = useState(false);
  const [changeTo, setChangeTo] = useState<string | null>(null);
  const firstOpen = c.stages.find((s) => !isDone(s)) ?? c.stages[c.stages.length - 1];
  const [selKey, setSelKey] = useState(firstOpen.key);
  const [postponing, setPostponing] = useState(false);
  const [newAt, setNewAt] = useState('');
  const [reason, setReason] = useState('');
  const toast = useToast();
  const team = contentTeamIds(c)
    .map((id) => members.find((m) => m.id === id))
    .filter((m): m is Member => !!m && m.active);
  const s = c.stages.find((x) => x.key === selKey) ?? c.stages[0];
  const lateOf = (st: Stage) => {
    const d = stageDelay(st);
    return { d, late: d > GRACE_MS && !isDone(st) };
  };
  const { d, late } = lateOf(s);
  const lock = lockReason(c, s, plan);
  const isAdmin = role?.level === 'admin';
  const assigned = s.assigneeIds.map((id) => members.find((m) => m.id === id)).filter((m): m is Member => !!m);
  const save = async (patch: Partial<Stage>, ok: string) => {
    try {
      await api.updateStage(c.id, s.key, patch);
      toast(ok);
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  return (
    <div>
      <div className={cn('grid grid-cols-2 gap-3', c.stages.length >= 5 ? 'xl:grid-cols-5' : 'xl:grid-cols-4')}>
        {c.stages.map((st, i) => {
          const l = lateOf(st).late;
          const on = st.key === s.key;
          const locked = !isStarted(st) && !!lockReason(c, st, plan);
          const people = st.assigneeIds.map((id) => members.find((m) => m.id === id)).filter((m): m is Member => !!m);
          return (
            <button
              key={st.key}
              onClick={() => setSelKey(st.key)}
              className={cn(
                'rounded-xl border bg-muted p-3 text-left transition hover:border-primary/60',
                on ? 'border-primary ring-2 ring-primary/30' : l ? 'border-danger/60' : 'border-border',
                locked && !on && 'opacity-60',
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold',
                    isDone(st)
                      ? 'bg-success text-black'
                      : l
                        ? 'bg-danger text-white'
                        : isStarted(st)
                          ? 'bg-primary text-white'
                          : 'bg-card text-muted-foreground',
                  )}
                >
                  {isDone(st) ? <Check className="size-3.5" /> : locked ? <Lock className="size-3" /> : i + 1}
                </span>
                <b className="truncate">{st.name}</b>
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <Tag s={st.status} />
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {isDone(st) && st.actualAt ? (
                  <>
                    Completed{' '}
                    <b className="text-foreground">
                      {fmtDate(st.actualAt)} · {fmtTime(st.actualAt)}
                    </b>
                  </>
                ) : (
                  <>
                    Due{' '}
                    <b className="text-foreground">
                      {fmtDate(st.plannedAt)} · {fmtTime(st.plannedAt)}
                    </b>
                  </>
                )}
              </div>
              <div className="mt-1 truncate text-xs">
                {people.length ? people.map((m) => m.name).join(', ') : <span className="text-danger">No owner yet</span>}
              </div>
            </button>
          );
        })}
      </div>
      {c.generalPost && (
        <p className="mt-2 text-xs text-muted-foreground">
          General Post: no shoot needed, so the shoot schedule and shoot stages are skipped.
        </p>
      )}

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-xl border border-border bg-muted/40 p-4 xl:col-start-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold">{s.name}</h3>
            <Tag s={s.status} />
            {late && <Badge tone="danger">{durationText(d)} late</Badge>}
            {isDone(s) && d > GRACE_MS && <Badge tone="warning">done {durationText(d)} late</Badge>}
            {isDone(s) && d < -GRACE_MS && <Badge tone="success">{durationText(d)} early</Badge>}
            {edit && s.key === 'shoot' && !isDone(s) && (
              <div className="ml-auto flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setPostponing(true);
                    setNewAt(s.plannedAt);
                    setReason('');
                  }}
                >
                  <Pause className="size-4" />
                  Postpone shoot
                </Button>
              </div>
            )}
          </div>

          {lock && !isDone(s) && (
            <Note tone={isAdmin ? 'warning' : 'danger'} className="mt-3 flex items-center gap-2 text-xs">
              <Lock className="size-3.5 shrink-0" />
              Locked: {lock}.{isAdmin ? ' As Admin you can still change the status with a reason.' : ''}
            </Note>
          )}

          <div className="mt-4 grid gap-5 lg:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <div>
              <div className="grid gap-3 rounded-xl border border-border bg-card p-3">
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <CalendarClock className="size-3.5" />
                    Deadline (complete this stage by)
                  </div>
                  <Input
                    type="datetime-local"
                    disabled={!edit}
                    value={s.plannedAt}
                    onChange={(e) => e.target.value && save({ plannedAt: e.target.value }, 'Deadline updated')}
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <CheckCircle2 className="size-3.5" />
                    Completed on
                  </div>
                  <div className="flex h-10 items-center rounded-[10px] border border-dashed border-border px-3">
                    {isDone(s) && s.actualAt ? (
                      <b>{fmtDT(s.actualAt)}</b>
                    ) : (
                      <span className="text-xs text-muted-foreground">Recorded automatically when finished</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <Field label="Status">
                  <Select disabled={!edit || (!!lock && !isAdmin)} value={s.status} onChange={(e) => setChangeTo(e.target.value)}>
                    {STAGE_FLOW[s.key].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Select>
                </Field>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  The date & time of each status change is recorded automatically and shown in Activity.
                </p>
              </div>
              {late && (
                <Field label="Reason for the delay (required)">
                  <Input
                    key={s.key + 'late'}
                    disabled={!edit}
                    className={cn(!s.delayReason && 'border-danger')}
                    placeholder="Why is this late?"
                    defaultValue={s.delayReason}
                    onBlur={(e) => e.target.value !== (s.delayReason ?? '') && save({ delayReason: e.target.value }, 'Delay reason saved')}
                  />
                </Field>
              )}
              <Field label="Notes">
                <Input
                  key={s.key}
                  disabled={!edit}
                  placeholder="Add a note for this stage"
                  defaultValue={s.notes}
                  onBlur={(e) => e.target.value !== s.notes && save({ notes: e.target.value }, 'Note saved')}
                />
              </Field>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground">Owner · {STAGE_OWNER[s.key]}</span>
                {edit && (
                  <Button variant="secondary" size="sm" onClick={() => setAssigning(true)}>
                    <UserCheck className="size-4" />
                    Assign
                  </Button>
                )}
              </div>
              {assigned.length === 0 ? (
                <p className="rounded-xl border border-dashed border-danger/60 px-3 py-3 text-muted-foreground">
                  No one assigned yet. A task with no owner does not start.
                </p>
              ) : (
                <ul className="grid gap-2">
                  {assigned.map((m) => (
                    <li key={m.id} className="flex items-center gap-2.5 rounded-xl border border-border bg-muted px-3 py-2">
                      <Avatar name={m.name} sm />
                      <b>{m.name}</b>
                      <span className="text-xs text-muted-foreground">{roles.find((r) => r.id === m.roleId)?.name}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-xs text-muted-foreground">You can assign anyone on this content's team (Team tab).</p>
            </div>
          </div>
        </div>

        <aside className="xl:sticky xl:top-4 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          <StageActivity key={s.key} c={c} members={members} stageKey={s.key} />
        </aside>

        <div className="min-w-0 xl:col-start-1 [&>*:first-child]:mt-0">
          <StageWork key={s.key} c={c} s={s} members={members} edit={edit} all={all} client={client} onOpenPublishing={onOpenPublishing} />
        </div>
      </div>

      {assigning && (
        <StageAssignModal
          c={c}
          stage={s}
          team={team}
          roles={roles}
          all={all}
          onClose={() => setAssigning(false)}
          onAddTeam={() => {
            setAssigning(false);
            onOpenTeam();
          }}
        />
      )}
      {changeTo && <StageStatusModal c={c} stage={s} plan={plan} to={changeTo} onClose={() => setChangeTo(null)} />}
      {postponing && (
        <Modal title="Postpone shoot" sub={c.name} onClose={() => setPostponing(false)}>
          <Field label="New shoot date & time">
            <Input type="datetime-local" value={newAt} onChange={(e) => setNewAt(e.target.value)} />
          </Field>
          <Field label="Reason (also logged as a client-side delay if it was the client)">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Client unavailable, rain at location" />
          </Field>
          <Actions>
            <Button variant="secondary" onClick={() => setPostponing(false)}>
              Cancel
            </Button>
            <Button
              disabled={!newAt || !reason.trim()}
              onClick={async () => {
                await api.updateStage(c.id, 'shoot', { plannedAt: newAt }, { type: 'Postponed', to: newAt, reason });
                toast('Shoot postponed');
                setPostponing(false);
              }}
            >
              Postpone
            </Button>
          </Actions>
        </Modal>
      )}
    </div>
  );
}
