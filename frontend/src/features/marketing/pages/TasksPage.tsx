import { useState } from 'react';
import { isDone, isStarted, lockReason } from '@/features/marketing/lib/content';
import { durationText, fmtDT } from '@/shared/lib/dates';
import { isStageLate, stageDelay } from '@/features/marketing/lib/delay';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useContentUI } from '@/features/marketing/components/content/useContentUI';
import { Badge, Button, Card, Empty, PageHead, Segmented, Table, Tag, Td, Th, Tr } from '@/shared/ui';

export function TasksPage() {
  const { contents, clients, plans } = useAll();
  const { user } = useAuth();
  const ui = useContentUI();
  const [show, setShow] = useState<'open' | 'done'>('open');
  const items = contents
    .flatMap((c) => c.stages.filter((s) => s.assigneeIds.includes(user!.id)).map((s) => ({ c, s })))
    .filter(({ s }) => (show === 'open' ? !isDone(s) : isDone(s) && s.status !== 'Skipped'))
    .sort((a, b) => a.s.plannedAt.localeCompare(b.s.plannedAt));
  const managed = contents.filter((c) => c.managerId === user!.id && c.publish.status !== 'Posted');
  return (
    <div>
      <PageHead title="My Tasks" sub="Only work assigned to you, earliest deadline first.">
        <Segmented
          value={show}
          onChange={setShow}
          options={[
            ['open', 'Open'],
            ['done', 'Done'],
          ]}
        />
      </PageHead>
      <Card>
        <h3>Assigned stages</h3>
        {items.length === 0 ? (
          <Empty>{show === 'open' ? 'Nothing assigned to you right now.' : 'No completed tasks yet.'}</Empty>
        ) : (
          <div className="overflow-auto">
            <Table>
              <thead>
                <Tr>
                  <Th>Task</Th>
                  <Th>Content</Th>
                  <Th>Due</Th>
                  <Th>Status</Th>
                  <Th />
                </Tr>
              </thead>
              <tbody>
                {items.map(({ c, s }) => (
                  <Tr key={c.id + s.key}>
                    <Td>
                      <b>{s.name}</b>
                    </Td>
                    <Td className="cursor-pointer hover:[&>td]:bg-muted" onClick={() => ui.open(c.id)}>
                      {c.name}
                      <div className="text-xs text-muted-foreground">{clients.find((x) => x.id === c.clientId)?.businessName}</div>
                    </Td>
                    <Td>
                      {fmtDT(s.plannedAt)} {isStageLate(s) && <Badge tone="danger">{durationText(stageDelay(s))} late</Badge>}
                    </Td>
                    <Td>
                      <Tag s={s.status} />
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {!isDone(s) &&
                          !isStarted(s) &&
                          lockReason(
                            c,
                            s,
                            plans.find((p) => p.id === c.planId),
                          ) && <Badge tone="muted">Waiting</Badge>}
                        <Button variant="secondary" size="sm" onClick={() => ui.open(c.id)}>
                          Open
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Card>
      {managed.length > 0 && (
        <Card>
          <h3>Content I manage (not yet posted)</h3>
          <div className="overflow-auto">
            <Table>
              <tbody>
                {managed.map((c) => (
                  <Tr className="cursor-pointer hover:[&>td]:bg-muted" key={c.id} onClick={() => ui.open(c.id)}>
                    <Td>
                      <b>{c.name}</b>
                    </Td>
                    <Td>{clients.find((x) => x.id === c.clientId)?.businessName}</Td>
                    <Td>{fmtDT(c.publish.scheduledAt)}</Td>
                    <Td>
                      <Tag s={c.publish.status} />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </div>
        </Card>
      )}
      {ui.node}
    </div>
  );
}
