import { Mail, Phone, UserPlus } from 'lucide-react';
import { isDone } from '@/features/marketing/lib/content';
import type { Member, Role } from '@/shared/types';
import { Avatar, Badge, Button, Empty, Table, Td, Th, Tr } from '@/shared/ui';
import type { Content } from '../../types';
import { contentTeamIds } from '../../lib/content';
import { fmtDate, fmtTime } from '@/shared/lib/dates';

/** Everyone on this content's team with their details and what they are responsible for. Editing happens in the Manage team popup. */
export function TeamTab({
  c,
  members,
  roles,
  edit,
  onManage,
}: {
  c: Content;
  members: Member[];
  roles: Role[];
  edit: boolean;
  onManage: () => void;
}) {
  const team = contentTeamIds(c)
    .map((id) => members.find((m) => m.id === id))
    .filter((m): m is Member => !!m);
  const roleOf = (m: Member) => roles.find((r) => r.id === m.roleId)?.name ?? '—';

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0!">Team ({team.length})</h3>
          <p className="text-muted-foreground">Add the people working on this content. Each stage is then assigned from this team.</p>
        </div>
        {edit && (
          <Button onClick={onManage}>
            <UserPlus className="size-4" />
            Add team members
          </Button>
        )}
      </div>
      {team.length === 0 ? (
        <Empty>No team yet. Use Add team members to build the team.</Empty>
      ) : (
        <div className="overflow-auto">
          <Table>
            <thead>
              <Tr>
                <Th>Member</Th>
                <Th>Role</Th>
                <Th>Responsible for</Th>
                <Th>Phone</Th>
                <Th>Email</Th>
              </Tr>
            </thead>
            <tbody>
              {team.map((m) => {
                const mine = c.stages.filter((s) => s.assigneeIds.includes(m.id));
                return (
                  <Tr key={m.id}>
                    <Td>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={m.name} sm />
                        <b>{m.name}</b>
                        {!m.active && <Badge>Inactive</Badge>}
                      </div>
                    </Td>
                    <Td className="text-muted-foreground">{roleOf(m)}</Td>
                    <Td>
                      <div className="flex flex-wrap gap-1.5">
                        {m.id === c.managerId && <Badge tone="primary">Content manager</Badge>}
                        {mine.map((s) => (
                          <Badge key={s.key} tone={isDone(s) ? 'success' : 'muted'}>
                            {s.name} · {fmtDate(s.plannedAt)} {fmtTime(s.plannedAt)}
                          </Badge>
                        ))}
                        {m.id !== c.managerId && mine.length === 0 && <span className="text-xs text-muted-foreground">No stage yet</span>}
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap">
                      {m.phone ? (
                        <a className="flex items-center gap-1.5 hover:text-primary" href={`tel:${m.phone}`}>
                          <Phone className="size-3.5" />
                          {m.phone}
                        </a>
                      ) : (
                        '—'
                      )}
                    </Td>
                    <Td>
                      {m.email ? (
                        <a className="flex items-center gap-1.5 text-muted-foreground hover:text-primary" href={`mailto:${m.email}`}>
                          <Mail className="size-3.5" />
                          {m.email}
                        </a>
                      ) : (
                        '—'
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}
    </div>
  );
}
