import { X } from 'lucide-react';
import { api } from '@/shared/api/index';
import { useToast } from '@/shared/hooks/toast';
import type { Member, Role } from '@/shared/types';
import { Actions, Avatar, Badge, Button, Field, FormSection, Modal, Select } from '@/shared/ui';
import type { Content } from '../../types';
import { contentTeamIds } from '../../lib/content';

/** Popup to set the content manager and add or remove team members. Changes save straight away. */
export function TeamManageModal({ c, members, roles, onClose }: { c: Content; members: Member[]; roles: Role[]; onClose: () => void }) {
  const toast = useToast();
  const ids = contentTeamIds(c);
  const team = ids.map((id) => members.find((m) => m.id === id)).filter((m): m is Member => !!m);
  const candidates = members.filter((m) => m.active && !ids.includes(m.id));
  const roleOf = (m: Member) => roles.find((r) => r.id === m.roleId)?.name ?? '—';

  const setManager = async (id: string) => {
    await api.saveContent({ ...c, managerId: id, teamIds: [...new Set([...ids, id])] });
    toast('Content manager updated');
  };
  const add = async (id: string) => {
    if (!id) return;
    await api.saveContent({ ...c, teamIds: [...ids, id] });
    toast('Added to the team');
  };
  const remove = async (m: Member) => {
    await api.saveContent({
      ...c,
      teamIds: ids.filter((x) => x !== m.id),
      stages: c.stages.map((s) => ({ ...s, assigneeIds: s.assigneeIds.filter((x) => x !== m.id) })),
    });
    toast(`${m.name} removed from the team`);
  };

  return (
    <Modal title="Add team members" sub={`Build the team for "${c.name}". Stages are assigned from this team.`} onClose={onClose} wide>
      <FormSection title="Content manager" />
      <Field label="Looks after this content overall">
        <Select value={c.managerId} onChange={(e) => setManager(e.target.value)}>
          {members
            .filter((m) => m.active || m.id === c.managerId)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} · {roleOf(m)}
              </option>
            ))}
        </Select>
      </Field>

      <FormSection title="Add a member" />
      <Field label="Team member">
        <Select disabled={candidates.length === 0} value="" onChange={(e) => add(e.target.value)}>
          <option value="">{candidates.length === 0 ? 'Everyone is already on the team' : 'Choose a member to add…'}</option>
          {candidates.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} · {roleOf(m)}
            </option>
          ))}
        </Select>
      </Field>

      <FormSection title={`Team (${team.length})`} />
      <ul className="mt-3 grid gap-2">
        {team.map((m) => {
          const isManager = m.id === c.managerId;
          const mine = c.stages.filter((s) => s.assigneeIds.includes(m.id));
          return (
            <li key={m.id} className="flex items-center gap-3 rounded-xl border border-border bg-muted px-3 py-2.5">
              <Avatar name={m.name} sm />
              <div className="min-w-0 flex-1">
                <b>{m.name}</b> <span className="text-xs text-muted-foreground">· {roleOf(m)}</span>
                <div className="mt-1 flex flex-wrap gap-1">
                  {isManager && <Badge tone="primary">Content manager</Badge>}
                  {mine.map((s) => (
                    <Badge key={s.key}>{s.name}</Badge>
                  ))}
                </div>
              </div>
              {!isManager && (
                <Button variant="ghost" size="sm" onClick={() => remove(m)} aria-label={`Remove ${m.name}`}>
                  <X className="size-4" />
                  Remove
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Actions>
        <Button onClick={onClose}>Done</Button>
      </Actions>
    </Modal>
  );
}
