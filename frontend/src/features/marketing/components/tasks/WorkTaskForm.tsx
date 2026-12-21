import { useState } from 'react';
import { Building2, Check, Globe } from 'lucide-react';
import type { WorkTask } from '@/features/marketing/types';
import { PRIORITIES, PRIORITY_TONE } from '@/features/marketing/lib/workTasks';
import { api } from '@/shared/api/index';
import { addDays, today } from '@/shared/lib/dates';
import { cn } from '@/shared/lib/cn';
import { useAll } from '@/shared/hooks/useAll';
import { useToast } from '@/shared/hooks/toast';
import { Actions, Avatar, Button, Field, FormRow, Input, Modal, Note, Select, Switch, Textarea } from '@/shared/ui';

/** Add or edit other work: what to do, for which client (or general), who does it, by when. */
export function WorkTaskForm({ edit, defaults, onClose }: { edit?: WorkTask; defaults?: Partial<WorkTask>; onClose: () => void }) {
  const { clients, members, roles } = useAll();
  const toast = useToast();
  const [f, setF] = useState<Partial<WorkTask>>(
    edit ?? {
      title: '',
      details: '',
      clientId: '',
      assigneeIds: [],
      dueAt: `${addDays(today(), 2)}T18:00`,
      priority: 'Normal',
      check: false,
      ...defaults,
    },
  );
  const [forClient, setForClient] = useState(!!(edit?.clientId ?? defaults?.clientId));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const people = members.filter((m) => m.active !== false);
  const roleOf = (id: string) => roles.find((r) => r.id === id)?.name ?? '';
  const picked = f.assigneeIds ?? [];
  const toggle = (id: string) => setF({ ...f, assigneeIds: picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id] });

  const save = async () => {
    if (forClient && !f.clientId) return setErr('Choose the client, or switch to General work.');
    setBusy(true);
    try {
      await api.saveWorkTask({ ...f, title: f.title ?? '', clientId: forClient ? f.clientId : undefined });
      toast(edit ? 'Task saved' : 'Task created and assigned');
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={edit ? 'Edit task' : 'Add task'} sub="Other work for your team, apart from the content stages." onClose={onClose} wide>
      <Field label="What needs to be done?">
        <Input
          value={f.title}
          autoFocus
          placeholder="e.g. Collect the new logo files"
          onChange={(e) => setF({ ...f, title: e.target.value })}
        />
      </Field>
      <Field label="Details (optional)">
        <Textarea
          rows={3}
          value={f.details}
          placeholder="Links, steps or anything they should know"
          onChange={(e) => setF({ ...f, details: e.target.value })}
        />
      </Field>

      {/* Client work or general work */}
      <div className="mt-3">
        <div className="mb-1.5 text-sm font-medium">Is this for a client?</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { on: true, icon: Building2, t: 'Client work', s: 'Related to one client' },
            { on: false, icon: Globe, t: 'General work', s: 'Agency work, not for a client' },
          ].map((o) => (
            <button
              key={o.t}
              type="button"
              onClick={() => setForClient(o.on)}
              className={cn(
                'flex items-center gap-3 rounded-xl border p-3 text-left',
                forClient === o.on ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted',
              )}
            >
              <o.icon className={cn('size-5', forClient === o.on ? 'text-primary' : 'text-muted-foreground')} />
              <span>
                <span className="block text-sm font-semibold">{o.t}</span>
                <span className="block text-xs text-muted-foreground">{o.s}</span>
              </span>
            </button>
          ))}
        </div>
        {forClient && (
          <Select className="mt-2" value={f.clientId ?? ''} onChange={(e) => setF({ ...f, clientId: e.target.value })}>
            <option value="">Choose the client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName} · {c.code}
              </option>
            ))}
          </Select>
        )}
      </div>

      {/* Who does it */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-sm font-medium">
          Who will do it?
          <span className="text-xs font-normal text-muted-foreground">
            {picked.length ? `${picked.length} chosen` : 'Choose one or more'}
          </span>
        </div>
        <div className="grid max-h-52 gap-1.5 overflow-auto rounded-xl border border-border p-2 sm:grid-cols-2">
          {people.map((m) => {
            const on = picked.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggle(m.id)}
                className={cn(
                  'flex items-center gap-2.5 rounded-lg p-2 text-left',
                  on ? 'bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted',
                )}
              >
                <Avatar name={m.name} sm />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{m.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{roleOf(m.roleId)}</span>
                </span>
                {on && <Check className="size-4 text-primary" />}
              </button>
            );
          })}
        </div>
      </div>

      <FormRow>
        <Field label="Deadline">
          <Input type="datetime-local" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} />
        </Field>
        <Field label="Priority">
          <div className="flex gap-1.5">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setF({ ...f, priority: p })}
                className={cn(
                  'h-10 flex-1 rounded-lg border text-xs font-semibold',
                  f.priority === p ? cn('border-transparent', PRIORITY_TONE[p]) : 'border-border text-muted-foreground hover:bg-muted',
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </Field>
      </FormRow>

      <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-muted/70 p-3">
        <span>
          <span className="block text-sm font-medium">Check the work before it is done</span>
          <span className="block text-xs text-muted-foreground">
            On: they submit it and you approve or send it back. Off: they mark it done themselves.
          </span>
        </span>
        <Switch on={!!f.check} onChange={(v) => setF({ ...f, check: v })} />
      </div>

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
          {edit ? 'Save task' : 'Create task'}
        </Button>
      </Actions>
    </Modal>
  );
}
