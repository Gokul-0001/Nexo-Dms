import { useState } from 'react';
import { isDone } from '@/features/marketing/lib/content';
import { GRACE_MS, stageDelay } from '@/features/marketing/lib/delay';
import { Member } from '@/shared/types/index';
import { STAGE_OPTS } from '@/features/marketing/constants';
import { api } from '@/shared/api/index';
import { durationText } from '@/shared/lib/dates';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import {
  Actions,
  Avatar,
  Badge,
  Button,
  Card,
  Field,
  FormRow,
  Input,
  Modal,
  Note,
  PageHead,
  Pill,
  Select,
  Table,
  Tag,
  Td,
  Th,
  Tr,
} from '@/shared/ui';

export function MembersPage() {
  const { members, roles, contents } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const [m, setM] = useState<Partial<Member> | null>(null);
  const [err, setErr] = useState('');
  const [un, setUn] = useState('');
  const stats = (id: string) => {
    const ss = contents.flatMap((c) => c.stages).filter((s) => s.assigneeIds.includes(id));
    const open = ss.filter((s) => !isDone(s)).length;
    const done = ss.filter((s) => isDone(s) && s.actualAt);
    const avg = done.length ? done.reduce((a, s) => a + stageDelay(s), 0) / done.length : 0;
    const lateN = done.filter((s) => stageDelay(s) > GRACE_MS).length;
    return { open, avg, lateN, doneN: done.length };
  };
  const save = async () => {
    if (!m?.name?.trim() || !m.email?.trim()) return setErr('Name and email are required');
    if (members.some((x) => x.email.toLowerCase() === m.email!.toLowerCase() && x.id !== m.id)) return setErr('Email already used');
    await api.saveMember({ ...m, name: m.name.trim(), email: m.email.trim() } as Member);
    toast('Member saved');
    setM(null);
  };
  return (
    <div>
      <PageHead title="Team Members" sub="Add people, assign a role, and say which stages they can work on.">
        {can('members', 'create') && (
          <Button
            onClick={() => {
              setErr('');
              setM({
                name: '',
                email: '',
                phone: '',
                roleId: roles.find((r) => r.level === 'team')?.id ?? roles[0]?.id,
                active: true,
                worksOn: [],
                unavailable: [],
              });
            }}
          >
            + Add member
          </Button>
        )}
      </PageHead>
      <Card>
        <div className="overflow-auto">
          <Table>
            <thead>
              <Tr>
                <Th>Member</Th>
                <Th>Role</Th>
                <Th>Works on</Th>
                <Th>Open tasks</Th>
                <Th>Avg delay</Th>
                <Th>Status</Th>
                <Th />
              </Tr>
            </thead>
            <tbody>
              {members.map((x) => {
                const s = stats(x.id);
                return (
                  <Tr key={x.id}>
                    <Td>
                      <div className="flex flex-wrap items-center gap-2">
                        <Avatar name={x.name} sm />
                        <div>
                          <b>{x.name}</b>
                          <div className="text-xs text-muted-foreground">{x.email}</div>
                        </div>
                      </div>
                    </Td>
                    <Td>{roles.find((r) => r.id === x.roleId)?.name ?? '—'}</Td>
                    <Td className="text-xs">
                      {x.worksOn.length ? x.worksOn.map((k) => STAGE_OPTS.find((o) => o[0] === k)?.[1].split(' ')[0]).join(', ') : '—'}
                    </Td>
                    <Td>{s.open}</Td>
                    <Td>
                      {s.doneN === 0 ? (
                        <span className="text-muted-foreground">—</span>
                      ) : s.avg > GRACE_MS ? (
                        <Badge tone="warning">{durationText(s.avg)}</Badge>
                      ) : (
                        <Badge tone="success">on time</Badge>
                      )}
                      <div className="text-xs text-muted-foreground">
                        {s.lateN}/{s.doneN} late
                      </div>
                    </Td>
                    <Td>
                      <Tag s={x.active ? 'Active' : 'Inactive'} />
                    </Td>
                    <Td>
                      {can('members', 'edit') && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setErr('');
                            setM(x);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      </Card>
      {m && (
        <Modal title={m.id ? 'Edit member' : 'Add member'} onClose={() => setM(null)}>
          <FormRow>
            <Field label="Name">
              <Input value={m.name ?? ''} onChange={(e) => setM({ ...m, name: e.target.value })} />
            </Field>
            <Field label="Phone">
              <Input value={m.phone ?? ''} onChange={(e) => setM({ ...m, phone: e.target.value })} />
            </Field>
          </FormRow>
          <Field label="Email (used to log in)">
            <Input type="email" value={m.email ?? ''} onChange={(e) => setM({ ...m, email: e.target.value })} />
          </Field>
          <FormRow>
            <Field label="Role">
              <Select value={m.roleId} onChange={(e) => setM({ ...m, roleId: e.target.value })}>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={m.active ? '1' : '0'} onChange={(e) => setM({ ...m, active: e.target.value === '1' })}>
                <option value="1">Active</option>
                <option value="0">Inactive</option>
              </Select>
            </Field>
          </FormRow>
          <div className="mt-3 text-xs font-semibold text-muted-foreground">Can be assigned to stages</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {STAGE_OPTS.map(([k, l]) => {
              const on = m.worksOn?.includes(k);
              return (
                <Pill
                  key={k}
                  active={on}
                  onClick={() => setM({ ...m, worksOn: on ? m.worksOn!.filter((x) => x !== k) : [...(m.worksOn ?? []), k] })}
                >
                  {l}
                </Pill>
              );
            })}
          </div>
          <div className="mt-3 text-xs font-semibold text-muted-foreground">Unavailable dates (leave, holiday)</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {(m.unavailable ?? []).map((d) => (
              <Pill active key={d} onClick={() => setM({ ...m, unavailable: m.unavailable!.filter((x) => x !== d) })}>
                {d} ✕
              </Pill>
            ))}
            <Input className="w-[160px]" type="date" value={un} onChange={(e) => setUn(e.target.value)} />
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={() => {
                if (un && !m.unavailable?.includes(un)) {
                  setM({ ...m, unavailable: [...(m.unavailable ?? []), un].sort() });
                  setUn('');
                }
              }}
            >
              Add
            </Button>
          </div>
          <div className="mt-1.5 text-xs text-muted-foreground">
            Cameramen are also shown as busy automatically when they already have a shoot that day.
          </div>
          {err && <Note tone="danger">{err}</Note>}
          <Actions>
            <Button variant="secondary" onClick={() => setM(null)}>
              Cancel
            </Button>
            <Button onClick={save}>Save member</Button>
          </Actions>
        </Modal>
      )}
    </div>
  );
}
